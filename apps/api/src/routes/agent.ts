import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import type { createRepositories } from "@personal-agent/infrastructure";
import { formatSse } from "@personal-agent/core";

import type { RunManager, RunStartInput } from "../services/run-manager.js";

type Repositories = ReturnType<typeof createRepositories>;

const conversationParamsSchema = z.object({
    id: z.string().uuid(),
});

const runParamsSchema = z.object({
    runId: z.string().uuid(),
});

const bodySchema = z.object({
    message: z.string().trim().min(1).max(12000),
});

const eventIdSchema = z.coerce.number().int().min(0);

function readLastEventId(request: FastifyRequest): number {
    const header = request.headers["last-event-id"];
    const query = (request.query as { after?: string } | undefined)?.after;

    const parsed = eventIdSchema.safeParse(
        typeof header === "string" ? header : query,
    );

    return parsed.success ? parsed.data : 0;
}

// Takes over the raw response and sends the SSE headers.
function openEventStream(reply: FastifyReply): void {
    reply.hijack();

    // Keep the headers that plugins (CORS) already set on the reply.
    for (const [name, value] of Object.entries(reply.getHeaders())) {
        if (value !== undefined) {
            reply.raw.setHeader(name, value as string | number | string[]);
        }
    }

    reply.raw.setHeader("Content-Type", "text/event-stream");
    reply.raw.setHeader("Cache-Control", "no-cache, no-transform");
    reply.raw.setHeader("Connection", "keep-alive");
    reply.raw.setHeader("X-Accel-Buffering", "no");

    reply.raw.writeHead(200);
    reply.raw.flushHeaders();
}

// Replays stored events after `afterSeq`, then follows the run live.
async function pipeRunToResponse(
    manager: RunManager,
    request: FastifyRequest,
    reply: FastifyReply,
    runId: string,
    afterSeq: number,
): Promise<void> {
    let closed = false;
    let detach: (() => void) | null = null;

    // A comment line keeps proxies from closing a quiet connection.
    const heartbeat = setInterval(() => {
        if (!closed && !reply.raw.writableEnded) {
            reply.raw.write(": keep-alive\n\n");
        }
    }, 15_000);

    const finish = (): void => {
        clearInterval(heartbeat);

        if (!reply.raw.writableEnded) {
            reply.raw.end();
        }
    };

    reply.raw.on("close", () => {
        closed = true;
        clearInterval(heartbeat);
        detach?.();
    });

    try {
        const handle = await manager.attach(runId, afterSeq, {
            send: (item) => {
                if (!closed && !reply.raw.writableEnded) {
                    reply.raw.write(formatSse(item.event, item.seq));
                }
            },
            sendTransient: (event) => {
                if (!closed && !reply.raw.writableEnded) {
                    reply.raw.write(formatSse(event));
                }
            },
            end: finish,
        });

        detach = handle.detach;

        // The client left while we were replaying.
        if (closed) {
            detach();
        }
    } catch (error) {
        request.log.error({ err: error, runId }, "Failed to stream run events");
        finish();
    }
}

export async function registerAgentRoutes(
    app: FastifyInstance,
    repositories: Repositories,
    runManager: RunManager | null,
): Promise<void> {
    const manager = runManager;

    // Returns the user id, or sends a 401 and returns null.
    async function authenticate(
        request: FastifyRequest,
        reply: FastifyReply,
    ): Promise<string | null> {
        const userId = request.headers["x-user-id"];

        if (
            typeof userId !== "string" ||
            !z.string().uuid().safeParse(userId).success
        ) {
            await reply.code(401).send({
                error: "A valid x-user-id header is required",
            });
            return null;
        }

        const user = await repositories.users.findById(userId);

        if (!user) {
            await reply.code(401).send({ error: "User not found" });
            return null;
        }

        return userId;
    }

    // Validates the request, then creates the user message and the run.
    // Sends the error response itself and returns null when something is wrong.
    async function prepareRun(
        request: FastifyRequest,
        reply: FastifyReply,
    ): Promise<RunStartInput | null> {
        const userId = await authenticate(request, reply);
        if (!userId) return null;

        const params = conversationParamsSchema.safeParse(request.params);

        if (!params.success) {
            await reply.code(400).send({ error: "Invalid conversation ID" });
            return null;
        }

        const body = bodySchema.safeParse(request.body);

        if (!body.success) {
            await reply.code(400).send({
                error: "Invalid request body",
                details: body.error.flatten(),
            });
            return null;
        }

        const conversationId = params.data.id;

        const conversation = await repositories.conversations.findById(
            conversationId,
            userId,
        );

        if (!conversation) {
            await reply.code(404).send({ error: "Conversation not found" });
            return null;
        }

        const userMessage = await repositories.messages.create(
            {
                conversationId,
                role: "user",
                content: body.data.message,
            },
            userId,
        );

        if (conversation.title === "New conversation") {
            const title = body.data.message.replace(/\s+/g, " ").trim();
            await repositories.conversations.updateTitle(
                conversationId,
                userId,
                title.length > 72 ? `${title.slice(0, 69)}...` : title,
            );
        }

        const run = await repositories.agentRuns.create({ conversationId });

        return {
            userId,
            conversationId,
            runId: run.id,
            userMessageId: userMessage.id,
            userMessageContent: userMessage.content,
        };
    }

    // ---------- Normal endpoint: one JSON response when the run ends ----------
    app.post("/api/conversations/:id/agent-runs", async (request, reply) => {
        if (!manager) {
            return reply.code(503).send({
                error: "LLM provider is not configured",
            });
        }

        const prepared = await prepareRun(request, reply);
        if (!prepared) return reply;

        const outcome = await manager.start(prepared).completion;

        if (outcome.status === "completed") {
            return reply.code(200).send({
                data: {
                    runId: prepared.runId,
                    conversationId: prepared.conversationId,
                    userMessageId: prepared.userMessageId,
                    assistantResponse: outcome.assistantResponse,
                    status: "completed",
                    iterationCount: outcome.iterationCount,
                    toolCallCount: outcome.toolCallCount,
                },
            });
        }

        if (outcome.status === "cancelled") {
            return reply.code(409).send({
                error: "Run was cancelled",
                runId: prepared.runId,
            });
        }

        return reply.code(502).send({
            error: "Agent execution failed",
            runId: prepared.runId,
        });
    });

    // ---------- Streaming endpoint: starts a run and streams its events ----------
    app.post(
        "/api/conversations/:id/agent-runs/stream",
        async (request, reply) => {
            if (!manager) {
                return reply.code(503).send({
                    error: "LLM provider is not configured",
                });
            }

            const prepared = await prepareRun(request, reply);
            if (!prepared) return reply;

            // The run continues even if this connection drops.
            manager.start(prepared);

            openEventStream(reply);
            await pipeRunToResponse(manager, request, reply, prepared.runId, 0);

            return reply;
        },
    );

    // ---------- Reconnect: replay missed events, then follow the run ----------
    app.get("/api/agent-runs/:runId/events", async (request, reply) => {
        if (!manager) {
            return reply.code(503).send({
                error: "LLM provider is not configured",
            });
        }

        const userId = await authenticate(request, reply);
        if (!userId) return reply;

        const params = runParamsSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({ error: "Invalid run ID" });
        }

        if (!(await manager.userOwnsRun(params.data.runId, userId))) {
            return reply.code(404).send({ error: "Run not found" });
        }

        openEventStream(reply);
        await pipeRunToResponse(
            manager,
            request,
            reply,
            params.data.runId,
            readLastEventId(request),
        );

        return reply;
    });

    // ---------- Cancel a running run ----------
    app.post("/api/agent-runs/:runId/cancel", async (request, reply) => {
        if (!manager) {
            return reply.code(503).send({
                error: "LLM provider is not configured",
            });
        }

        const userId = await authenticate(request, reply);
        if (!userId) return reply;

        const params = runParamsSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({ error: "Invalid run ID" });
        }

        if (!(await manager.userOwnsRun(params.data.runId, userId))) {
            return reply.code(404).send({ error: "Run not found" });
        }

        if (!manager.cancel(params.data.runId, userId)) {
            return reply.code(409).send({ error: "Run is not active" });
        }

        return reply.code(202).send({
            data: { runId: params.data.runId, status: "cancelling" },
        });
    });
}
