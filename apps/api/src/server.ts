import "dotenv/config";
import { buildApiApp } from "./composition.js";

async function main(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("DATABASE_URL is not defined");

    const { app, llmProvider } = await buildApiApp(databaseUrl);

    console.log(
        llmProvider
            ? `LLM provider configured: ${llmProvider.name}`
            : "GROQ_API_KEY is missing. AI chat endpoint will return 503.",
    );

    const port = Number(process.env.API_PORT ?? 4000);
    await app.listen({ port, host: "0.0.0.0" });
    console.log(`API server listening on port ${port}`);
}

main().catch((error) => {
    console.error("Failed to start API:", error);
    process.exitCode = 1;
});