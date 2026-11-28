import "dotenv/config";
import {createDatabase, createRepositories,} from "@personal-agent/infrastructure";
import { LocalEmbeddingProvider,} from "@personal-agent/integrations";
import { DocumentRetrievalService,} from "../services/document-retrieval.service.js";
import { buildRAGContext } from "@personal-agent/agent-runtime";

async function main(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL;
    const userId = process.env.USER_ID;
    const query = process.argv.slice(2).join(" ").trim();

    if (!databaseUrl) {
        throw new Error("DATABASE_URL is not defined");
    }

    if (!userId) {
        throw new Error("USER_ID is not defined");
    }

    if (!query) {
        throw new Error(
            'Provide a question. Example: pnpm exec tsx apps/api/src/scripts/search-documents.ts "What is RAG?"',
        );
    }

    const database = createDatabase(databaseUrl);
    try {
        await database.checkConnection();

        const repositories = createRepositories(database.db);
        const embeddingProvider = new LocalEmbeddingProvider();

        const retrievalService = new DocumentRetrievalService({
            documents: repositories.documents,
            embeddingProvider,
        });

        console.log("Searching documents...");
        console.log(`Question: ${query}\n`);

        const results = await retrievalService.retrieve(
            userId,
            query,
            { limit: 5, minSimilarity: 0.30,},
        );

        console.log("Retrieved chunks:");

        for (const result of results) {
            console.log({
                filename: result.filename,
                chunkId: result.chunk.id,
                similarity: result.similarity,
                content: result.chunk.content,
            });
        }

        const context = buildRAGContext(results);

        console.log("\nGenerated RAG context:\n");
        console.log(context.text);

        console.log("\nSources:");
        console.log(context.sources);
    } finally {
        await database.close();
    }
}

main().catch((error: unknown) => {
    console.error("Document search failed:", error);
    process.exitCode = 1;
});
