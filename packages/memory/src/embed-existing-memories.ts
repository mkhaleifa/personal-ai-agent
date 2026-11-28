import "dotenv/config";
import { createDatabase, createRepositories } from "@personal-agent/infrastructure";
import { LocalEmbeddingProvider } from "@personal-agent/integrations";
import { MemoryEmbeddingService } from "@personal-agent/memory";

const database = createDatabase(process.env.DATABASE_URL!);
const repos = createRepositories(database.db);

const service = new MemoryEmbeddingService({
    memories: repos.memories,
    embeddings: repos.memoryEmbeddings,
    provider: new LocalEmbeddingProvider(),
});

console.log(await service.embedUserMemories("f405d21b-d544-4cb9-b401-ee75e8e043f3"));
// : { processed: 2, created: 2, skipped: 0 }

await database.close();