
import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";

import { registerDocumentRoutes } from "./routes/documents.js";
import type { DocumentIngestionService } from "./services/document-ingestion.service.js";

import type { createRepositories } from "@personal-agent/infrastructure";
import type { LLMProvider } from "@personal-agent/core";

import {
    createMetrics,
    type AgentMetrics,
} from "@personal-agent/observability";

import { registerAgentRoutes } from "./routes/agent.js";
import { registerUserRoutes } from "./routes/users.js";
import { registerConversationRoutes } from "./routes/conversations.js";
import { registerAIRoutes } from "./routes/ai.js";
import { registerObservabilityRoutes } from "./routes/observability.js";

import type { RunManager } from "./services/run-manager.js";

import { registerMemoryRoutes } from "./routes/memories.js";
import type { MemoryEmbeddingService } from "@personal-agent/memory";

type Repositories = ReturnType<typeof createRepositories>;

export async function createApp(
    repositories: Repositories,
    llmProvider: LLMProvider | null = null,
    runManager: RunManager | null = null,
    metrics: AgentMetrics = createMetrics(),
    memoryEmbeddingService: MemoryEmbeddingService | null = null,
    documentIngestionService: DocumentIngestionService | null = null,
) {
    const app = Fastify({
        logger: true,
    });

    // --------------------------------------------------
    // 1. CORS
    // --------------------------------------------------

    await app.register(cors, {
        origin: process.env.WEB_ORIGIN ?? true,

        methods: [
            "GET",
            "POST",
            "PATCH",
            "DELETE",
            "OPTIONS",
        ],

        allowedHeaders: [
            "content-type",
            "x-user-id",
            "last-event-id",
        ],
    });

    // --------------------------------------------------
    // 2. Multipart file uploads
    // --------------------------------------------------

    await app.register(multipart, {
        limits: {
            files: 1,
            fileSize: 20 * 1024 * 1024,
        },
    });

    // --------------------------------------------------
    // 3. Health check
    // --------------------------------------------------

    app.get("/health", async () => {
        return {
            status: "ok",
            service: "personal-ai-agent-api",
            timestamp: new Date().toISOString(),
        };
    });

    // --------------------------------------------------
    // 4. User routes
    // --------------------------------------------------

    await registerUserRoutes(
        app,
        repositories,
    );

    // --------------------------------------------------
    // 5. Conversation routes
    // --------------------------------------------------

    await registerConversationRoutes(
        app,
        repositories,
    );

    // --------------------------------------------------
    // 6. Memory routes
    // --------------------------------------------------

    await registerMemoryRoutes(
        app,
        repositories,
        memoryEmbeddingService,
    );

    // --------------------------------------------------
    // 7. Document routes
    // --------------------------------------------------

    await registerDocumentRoutes(
        app,
        repositories,
        documentIngestionService,
    );

    // --------------------------------------------------
    // 8. AI routes
    // --------------------------------------------------

    await registerAIRoutes(
        app,
        repositories,
        llmProvider,
    );

    // --------------------------------------------------
    // 9. Agent routes
    // --------------------------------------------------

    await registerAgentRoutes(
        app,
        repositories,
        runManager,
    );

    // --------------------------------------------------
    // 10. Observability routes
    // --------------------------------------------------

    await registerObservabilityRoutes(
        app,
        metrics.registry,
    );

    // --------------------------------------------------
    // 11. Global error handler
    // --------------------------------------------------

    app.setErrorHandler((error, request, reply) => {
        request.log.error(error);

        const databaseError = error as {
            code?: string;
        };

        if (databaseError.code === "23505") {
            return reply.code(409).send({
                error: "CONFLICT",
                message:
                    "A resource with the same unique value already exists",
            });
        }

        return reply.code(500).send({
            error: "INTERNAL_SERVER_ERROR",
            message: "An unexpected server error occurred",
        });
    });

    return app;
}
