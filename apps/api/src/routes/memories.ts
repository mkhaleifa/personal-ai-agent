
import type { FastifyInstance } from "fastify";
import { z } from "zod";

import type { createRepositories } from "@personal-agent/infrastructure";
import type { MemoryEmbeddingService } from "@personal-agent/memory";
type Repositories = ReturnType<typeof createRepositories>;

const paramsSchema = z.object({
    id: z.string().uuid(),
});

const querySchema = z.object({
    kind: z.enum(["semantic", "episodic"]).optional(),
    category: z.enum([
        "profile",
        "preference",
        "skill",
        "goal",
        "project",
        "constraint",
        "fact",
    ]).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
});

const updateSchema = z.object({
    content: z.string().trim().min(1).max(5000).optional(),
    confidence: z.number().min(0).max(1).optional(),
    importance: z.number().min(0).max(1).optional(),
    occurredAt: z.string().date().nullable().optional(),
}).refine(
    (value) => Object.keys(value).length > 0,
    { message: "At least one field must be provided" },
);

function normalizeContent(content: string): string {
    return content
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();
}

export async function registerMemoryRoutes(
    app: FastifyInstance,
    repositories: Repositories,
    embeddingService: MemoryEmbeddingService | null = null,
): Promise<void> {
    async function authenticate(request: {
        headers: Record<string, string | string[] | undefined>;
    }): Promise<string | null> {
        const userId = request.headers["x-user-id"];

        if (
            typeof userId !== "string" ||
            !z.string().uuid().safeParse(userId).success
        ) {
            return null;
        }

        const user = await repositories.users.findById(userId);

        return user ? userId : null;
    }

    // GET /api/memories
    app.get("/api/memories", async (request, reply) => {
        const userId = await authenticate(request);

        if (!userId) {
            return reply.code(401).send({
                error: "A valid user is required",
            });
        }

        const parsed = querySchema.safeParse(request.query);

        if (!parsed.success) {
            return reply.code(400).send({
                error: "Invalid memory filters",
                details: parsed.error.flatten(),
            });
        }

        const memories = await repositories.memories.listByUserId(
            userId,
            parsed.data,
        );

        return reply.send({
            data: memories,
        });
    });

    // GET /api/memories/:id
    app.get("/api/memories/:id", async (request, reply) => {
        const userId = await authenticate(request);

        if (!userId) {
            return reply.code(401).send({
                error: "A valid user is required",
            });
        }

        const params = paramsSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({
                error: "Invalid memory ID",
            });
        }

        const memory = await repositories.memories.findById(
            params.data.id,
            userId,
        );

        if (!memory) {
            return reply.code(404).send({
                error: "Memory not found",
            });
        }

        return reply.send({
            data: memory,
        });
    });

    // PATCH /api/memories/:id
    app.patch("/api/memories/:id", async (request, reply) => {
        const userId = await authenticate(request);

        if (!userId) {
            return reply.code(401).send({
                error: "A valid user is required",
            });
        }

        const params = paramsSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({
                error: "Invalid memory ID",
            });
        }

        const body = updateSchema.safeParse(request.body);

        if (!body.success) {
            return reply.code(400).send({
                error: "Invalid memory update",
                details: body.error.flatten(),
            });
        }

        const updateInput = {
            ...body.data,
            ...(body.data.content !== undefined
                ? {
                    normalizedContent: normalizeContent(
                        body.data.content,
                    ),
                }
                : {}),
        };

        const updated = await repositories.memories.update(
            params.data.id,
            userId,
            updateInput,
        );

        if (!updated) {
            return reply.code(404).send({
                error: "Memory not found",
            });
        }

        let embeddingSync:
            | "synced"
            | "failed"
            | "not_required"
            | "not_configured" = "not_required";

        if (body.data.content !== undefined) {
            if (embeddingService) {
                try {
                    await embeddingService.refreshMemoryEmbedding(
                        updated.id,
                        userId,
                    );

                    embeddingSync = "synced";
                } catch (error) {
                    request.log.error(
                        { err: error, memoryId: updated.id },
                        "Memory embedding refresh failed",
                    );

                    embeddingSync = "failed";
                }
            } else {
                embeddingSync = "not_configured";
            }
        }

        return reply.send({
            data: {
                memory: updated,
                embeddingSync,
            },
        });
    });

    // DELETE /api/memories/:id
    app.delete("/api/memories/:id", async (request, reply) => {
        const userId = await authenticate(request);

        if (!userId) {
            return reply.code(401).send({
                error: "A valid user is required",
            });
        }

        const params = paramsSchema.safeParse(request.params);

        if (!params.success) {
            return reply.code(400).send({
                error: "Invalid memory ID",
            });
        }

        const deleted = await repositories.memories.delete(
            params.data.id,
            userId,
        );

        if (!deleted) {
            return reply.code(404).send({
                error: "Memory not found",
            });
        }

        return reply.code(204).send();
    });
}
