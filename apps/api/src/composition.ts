import {
    createDatabase,
    createRepositories,
    DrizzleAgentRunEventRepository,
} from "@personal-agent/infrastructure";

import {
    GroqProvider,
    LocalEmbeddingProvider,
} from "@personal-agent/integrations";

import {
    MemoryService,
    MemoryExtractor,
    MemoryEmbeddingService,
    MemoryIngestionService,
    MemoryRetrievalService,
} from "@personal-agent/memory";

import {
    createMetrics,
    createObservability,
    createStructuredLogger,
} from "@personal-agent/observability";

import type { LLMProvider } from "@personal-agent/core";

import { DocumentIngestionService } from "./services/document-ingestion.service.js";

import { createApp } from "./app.js";
import { DocumentRetrievalService } from "./services/document-retrieval.service.js";
import { RunManager } from "./services/run-manager.js";

type Repositories = ReturnType<typeof createRepositories>;
type Database = ReturnType<typeof createDatabase>;

export interface ApiApp {
    app: Awaited<ReturnType<typeof createApp>>;
    database: Database;
    repositories: Repositories;
    llmProvider: GroqProvider | null;
}

// Sleeps, but stops early if the run is cancelled.
function abortableSleep(
    ms: number,
    signal?: AbortSignal,
): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new Error("Run was cancelled"));
            return;
        }

        const onAbort = () => {
            clearTimeout(timer);
            reject(new Error("Run was cancelled"));
        };

        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);

        signal?.addEventListener("abort", onAbort, {
            once: true,
        });
    });
}

// DEBUG ONLY: adds a delay to model calls so cancellation can be tested.
function withDebugDelay(
    provider: LLMProvider,
    ms: number,
): LLMProvider {
    return {
        name: provider.name,

        generate: async (messages, options) => {
            await abortableSleep(ms, options?.signal);

            return provider.generate(messages, options);
        },
    };
}

export async function buildApiApp(
    databaseUrl: string,
): Promise<ApiApp> {
    const database = createDatabase(databaseUrl);

    try {
        await database.checkConnection();

        const repositories = createRepositories(database.db);

        // --------------------------------------------------
        // 1. Observability
        // --------------------------------------------------

        const metrics = createMetrics();

        const structuredLogger = createStructuredLogger();

        const observability = createObservability({
            metrics,
            logger: structuredLogger,
        });

        // --------------------------------------------------
        // 2. Embedding provider
        // --------------------------------------------------

        // One instance is shared by memory and document retrieval.
        const embeddingProvider = new LocalEmbeddingProvider();


        const memoryEmbeddingService = new MemoryEmbeddingService({
            memories: repositories.memories,
            embeddings: repositories.memoryEmbeddings,
            provider: embeddingProvider,
        });


        const documentIngestion = new DocumentIngestionService({
            documents: repositories.documents,
            embeddingProvider,
        });


        // --------------------------------------------------
        // 3. LLM provider
        // --------------------------------------------------

        const groqApiKey = process.env.GROQ_API_KEY;

        const llmProvider: GroqProvider | null = groqApiKey
            ? new GroqProvider({
                apiKey: groqApiKey,
                model:
                    process.env.GROQ_MODEL ??
                    "openai/gpt-oss-20b",
            })
            : null;

        // --------------------------------------------------
        // 4. Memory ingestion
        // --------------------------------------------------
        const memoryIngestion = llmProvider
            ? new MemoryIngestionService(
                new MemoryExtractor(llmProvider, { logger: console }),
                new MemoryService(repositories.memories),
                memoryEmbeddingService,
                console,
            )
            : null;

        // --------------------------------------------------
        // 5. Optional debug delay
        // --------------------------------------------------

        const debugDelayMs = Number(
            process.env.AGENT_DEBUG_DELAY_MS ?? "0",
        );

        const runProvider: LLMProvider | null = llmProvider
            ? debugDelayMs > 0
                ? withDebugDelay(llmProvider, debugDelayMs)
                : llmProvider
            : null;

        // --------------------------------------------------
        // 6. Run manager
        // --------------------------------------------------

        const runManager = runProvider
            ? new RunManager({
                repositories,

                runEvents: new DrizzleAgentRunEventRepository(
                    database.db,
                ),

                provider: runProvider,

                memoryIngestion,

                retrievers: {
                    documentRetriever: new DocumentRetrievalService({
                        documents: repositories.documents,
                        embeddingProvider,
                    }),

                    memoryRetriever: new MemoryRetrievalService({
                        provider: embeddingProvider,
                        embeddings: repositories.memoryEmbeddings,
                    }),

                    documentMinSimilarity: Number(
                        process.env.RAG_MIN_SIMILARITY ?? "0.3",
                    ),

                    memoryMinSimilarity: Number(
                        process.env.MEMORY_MIN_SIMILARITY ?? "0.3",
                    ),
                },

                logger: console,

                // Day 17: record run, LLM, tool and span metrics.
                observability,
            })
            : null;

        // --------------------------------------------------
        // 7. Create Fastify app
        // --------------------------------------------------

        const app = await createApp(
            repositories,
            llmProvider,
            runManager,
            metrics,
            memoryEmbeddingService,
            documentIngestion
        );

        // --------------------------------------------------
        // 8. Graceful shutdown
        // --------------------------------------------------

        app.addHook("onClose", async () => {
            await database.close();
        });

        return {
            app,
            database,
            repositories,
            llmProvider,
        };
    } catch (error) {
        await database.close();
        throw error;
    }
}