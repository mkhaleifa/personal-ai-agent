
import "dotenv/config";

import {
    createDatabase,
    createRepositories,
} from "@personal-agent/infrastructure";

import {
    LocalEmbeddingProvider,
} from "@personal-agent/integrations";

import {
    DocumentIngestionService,
} from "../services/document-ingestion.service.js";

async function main(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL;
    const userId = process.env.USER_ID;
    const filePath = process.argv[2];

    if (!databaseUrl) {
        throw new Error("DATABASE_URL is not defined");
    }

    if (!userId) {
        throw new Error("USER_ID is not defined in .env");
    }

    if (!filePath) {
        throw new Error(
            "Please provide a file path. Example: ./sample-docs/notes.md",
        );
    }

    const database = createDatabase(databaseUrl);

    try {
        await database.checkConnection();

        const repositories = createRepositories(database.db);

        const embeddingProvider = new LocalEmbeddingProvider();

        const ingestionService = new DocumentIngestionService({
            documents: repositories.documents,
            embeddingProvider,
        });

        console.log("Starting document ingestion...");
        console.log(`File: ${filePath}`);

        const result = await ingestionService.ingestFile(
            userId,
            filePath,
        );

        console.log("\nDocument ingestion result:");
        console.log(result);

        if (result.duplicate) {
            console.log("\nThis document was already ingested.");
        } else {
            console.log("\nDocument successfully ingested.");
        }
    } finally {
        await database.close();
    }
}

main().catch((error: unknown) => {
    console.error("Document ingestion failed:", error);
    process.exitCode = 1;
});
