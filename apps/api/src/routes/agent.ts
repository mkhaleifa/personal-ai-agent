import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { createRepositories } from "@personal-agent/infrastructure";

import type { MemoryIngestionService } from "@personal-agent/memory";

import {
    createAgentGraph,
    createDefaultToolRegistry,
    DEFAULT_TOOL_POLICY,
    type AgentRuntimeDependencies,
} from "@personal-agent/agent-runtime";

import {
    formatSse,
    type AgentStreamEvent,
    type LLMProvider,
} from "@personal-agent/core";

type Repositories = ReturnType<typeof createRepositories>;

export type AgentRetrievers = Pick<
    AgentRuntimeDependencies,
    | "documentRetriever"
    | "memoryRetriever"
    | "documentMinSimilarity"
    | "memoryMinSimilarity"
>;

const paramsSchema = z.object({
    id: z.string().uuid(),
});

const bodySchema = z.object({
    message: z.string().trim().min(1).max(12000),
});

interface PreparedRun {
    provider: LLMProvider;
    userId: string;
    conversationId: string;
    userMessageId: string;
    userMessageContent: string;
    runId: string;
}

export async function registerAgentRoutes(
    app: FastifyInstance,
    repositories: Repositories,
    provider: LLMProvider | null,
    memoryIngestion: MemoryIngestionService | null = null,
    retrievers: AgentRetrievers = {},
): Promise<void> {
    // Validates the request, then creates the user message and the run.
    // Sends the error response itself and returns null when something is wrong.
    async function prepareRun(
        request: FastifyRequest,
        reply: FastifyReply,
    ): Promise<PreparedRun | null> {
        const userId = request.headers["x-user-id"];

        if (typeof userId !== "string" || !z.string().uuid().safeParse(userId).success) {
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

        const params = paramsSchema.safeParse(request.params);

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

        if (!provider) {
            await reply.code(503).send({
                error: "LLM provider is not configured",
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

        const run = await repositories.agentRuns.create({ conversationId });
        return {
            provider,
            userId,
            conversationId,
            userMessageId: userMessage.id,
            userMessageContent: userMessage.content,
            runId: run.id,
        };
    }

    // Runs the graph, then starts memory extraction in the background.
    async function executeRun(
        prepared: PreparedRun,
        request: FastifyRequest,
        onEvent?: (event: AgentStreamEvent) => void,
    ) {
        const graph = createAgentGraph({
            provider: prepared.provider,
            messages: repositories.messages,
            agentRuns: repositories.agentRuns,
            toolRegistry: createDefaultToolRegistry(),
            toolPolicy: DEFAULT_TOOL_POLICY,
            ...retrievers,
            onEvent,
            logger: {
                warn: (message, meta) => request.log.warn({ meta }, message),
            },
        });

        const result = await graph.invoke({
            userId: prepared.userId,
            conversationId: prepared.conversationId,
            runId: prepared.runId,
        });

        if (memoryIngestion) {
            void memoryIngestion
                .ingest(prepared.userId, [
                    {
                        id: prepared.userMessageId,
                        role: "user",
                        content: prepared.userMessageContent,
                    },
                ])
                .catch((err) =>
                    request.log.error(
                        { err, runId: prepared.runId },
                        "Memory ingestion failed",
                    ),
                );
        }
        return result;
    }

    async function markRunFailed(
        prepared: PreparedRun,
        error: unknown,
        request: FastifyRequest,
    ): Promise<void> {
        request.log.error(
            { err: error, runId: prepared.runId },
            "Agent execution failed",
        );
        try {
            await repositories.agentRuns.fail(
                prepared.runId,
                error instanceof Error
                    ? error.message
                    : "Unknown agent execution error",
            );
        } catch (persistenceError) {
            request.log.error(
                { err: persistenceError, runId: prepared.runId },
                "Failed to mark agent run as failed",
            );
        }
    }

    // ---------- Normal endpoint: one JSON response at the end ----------
    app.post("/api/conversations/:id/agent-runs", async (request, reply) => {
        const prepared = await prepareRun(request, reply);
        if (!prepared) return reply;
        try {
            const result = await executeRun(prepared, request);
            return reply.code(200).send({
                data: {
                    runId: prepared.runId,
                    conversationId: prepared.conversationId,
                    userMessageId: prepared.userMessageId,
                    assistantResponse: result.assistantResponse,
                    status: "completed",
                    iterationCount: result.iterationCount,
                    toolCallCount: result.toolCallCount,
                },
            });
        } catch (error) {
            await markRunFailed(prepared, error, request);

            return reply.code(502).send({
                error: "Agent execution failed",
                runId: prepared.runId,
            });
        }
    });

    // ---------- Streaming endpoint: Server-Sent Events ----------
    app.post(
        "/api/conversations/:id/agent-runs/stream",
        async (request, reply) => {
            const prepared = await prepareRun(request, reply);
            if (!prepared) return reply;

            let clientClosed = false;
            reply.raw.on("close", () => {
                clientClosed = true;
            });
// We write the response ourselves, so copy over the headers the cors
// plugin already set on the reply, then add the SSE headers.
            reply.hijack();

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
            const send = (event: AgentStreamEvent): void => {
                if (clientClosed || reply.raw.writableEnded) return;
                reply.raw.write(formatSse(event));
            };

            try {
                const result = await executeRun(prepared, request, send);

                send({
                    type: "done",
                    runId: prepared.runId,
                    assistantResponse: result.assistantResponse,
                    iterationCount: result.iterationCount,
                    toolCallCount: result.toolCallCount,
                });
            } catch (error) {
                await markRunFailed(prepared, error, request);

                send({
                    type: "error",
                    message: "Agent execution failed",
                    runId: prepared.runId,
                });
            } finally {
                if (!reply.raw.writableEnded) {
                    reply.raw.end();
                }
            }
        },
    );
}