import { createDatabase, createRepositories } from "@personal-agent/infrastructure";
import { GroqProvider, LocalEmbeddingProvider } from "@personal-agent/integrations";

type Repositories = ReturnType<typeof createRepositories>;
type Database = ReturnType<typeof createDatabase>;

export interface ApiApp {
    app: Awaited<ReturnType<typeof createApp>>;
    database: Database;
    repositories: Repositories;
    llmProvider: GroqProvider | null;
}


import {
    MemoryService,
    MemoryExtractor,
    MemoryEmbeddingService,
    MemoryIngestionService,
    MemoryRetrievalService,
} from "@personal-agent/memory";

import { createApp } from "./app.js";
import { DocumentRetrievalService } from "./services/document-retrieval.service.js";

export async function buildApiApp(databaseUrl: string): Promise<ApiApp> {
    const database = createDatabase(databaseUrl);

    try {
        await database.checkConnection();

        const repositories = createRepositories(database.db);

        // One instance, so the embedding model loads once.
        const embeddingProvider = new LocalEmbeddingProvider();

        const groqApiKey = process.env.GROQ_API_KEY;
        const llmProvider = groqApiKey
            ? new GroqProvider({
                apiKey: groqApiKey,
                model: process.env.GROQ_MODEL ?? "openai/gpt-oss-20b",
            })
            : null;

        const memoryIngestion = llmProvider
            ? new MemoryIngestionService(
                new MemoryExtractor(llmProvider, { logger: console }),
                new MemoryService(repositories.memories),
                new MemoryEmbeddingService({
                    memories: repositories.memories,
                    embeddings: repositories.memoryEmbeddings,
                    provider: embeddingProvider,
                }),
                console,
            )
            : null;

        const app = await createApp(repositories, llmProvider, memoryIngestion, {
            documentRetriever: new DocumentRetrievalService({
                documents: repositories.documents,
                embeddingProvider,
            }),
            memoryRetriever: new MemoryRetrievalService({
                provider: embeddingProvider,
                embeddings: repositories.memoryEmbeddings,
            }),
            documentMinSimilarity: Number(process.env.RAG_MIN_SIMILARITY ?? "0.3"),
            memoryMinSimilarity: Number(process.env.MEMORY_MIN_SIMILARITY ?? "0.3"),
        });

        app.addHook("onClose", async () => {
            await database.close();
        });

        return { app, database, repositories, llmProvider };
    } catch (error) {
        await database.close();
        throw error;
    }
}