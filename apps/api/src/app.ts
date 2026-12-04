import Fastify from "fastify";
import cors from "@fastify/cors";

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

type Repositories = ReturnType<typeof createRepositories>;

import { registerMemoryRoutes } from "./routes/memories.js";
import type { MemoryEmbeddingService } from "@personal-agent/memory";

export async function createApp(
    repositories: Repositories,
    llmProvider: LLMProvider | null = null,
    runManager: RunManager | null = null,
    metrics: AgentMetrics = createMetrics(),
    memoryEmbeddingService: MemoryEmbeddingService | null = null,
) {
    const app = Fastify({
        logger: true,
    });

    // --------------------------------------------------
    // 1. CORS
    // --------------------------------------------------

    await app.register(cors, {
        origin: true,

        allowedHeaders: [
            "content-type",
            "x-user-id",
            "last-event-id",
        ],

        methods: [
            "GET",
            "POST",
            "PATCH",
            "DELETE",
            "OPTIONS",
        ],
    });

    // --------------------------------------------------
    // 2. Health check
    // --------------------------------------------------

    app.get("/health", async () => {
        return {
            status: "ok",
            service: "personal-ai-agent-api",
            timestamp: new Date().toISOString(),
        };
    });

    // --------------------------------------------------
    // 3. User routes
    // --------------------------------------------------

    await registerUserRoutes(
        app,
        repositories,
    );

    // --------------------------------------------------
    // 4. Conversation routes
    // --------------------------------------------------

    await registerConversationRoutes(
        app,
        repositories,
    );


    await registerMemoryRoutes(
        app,
        repositories,
        memoryEmbeddingService,
    );

    // --------------------------------------------------
    // 5. AI routes
    // --------------------------------------------------

    await registerAIRoutes(
        app,
        repositories,
        llmProvider,
    );

    // --------------------------------------------------
    // 6. Agent routes
    // --------------------------------------------------

    await registerAgentRoutes(
        app,
        repositories,
        runManager,
    );

    // --------------------------------------------------
    // 7. Observability routes
    // --------------------------------------------------

    await registerObservabilityRoutes(
        app,
        metrics.registry,
    );

    // --------------------------------------------------
    // 8. Global error handler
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