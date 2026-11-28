import type { MemorySourceMessage } from "@personal-agent/core";
import type { MemoryExtractor } from "./memory-extractor.js";
import type { MemoryService, SaveMemoryResult } from "./memory-service.js";
import type { MemoryEmbeddingService } from "./memory-embedding-service.js";

export class MemoryIngestionService {
    constructor(
        private readonly extractor: MemoryExtractor,
        private readonly memories: MemoryService,
        private readonly embeddings: MemoryEmbeddingService,
        private readonly logger?: { warn(message: string, meta?: unknown): void },
    ) {}

    async ingest(
        userId: string,
        messages: MemorySourceMessage[],
    ): Promise<SaveMemoryResult[]> {
        const candidates = await this.extractor.extract({ messages });

        if (candidates.length === 0) return [];

        const results = await this.memories.saveCandidates(userId, candidates);

        for (const { memory } of results) {
            try {
                await this.embeddings.embedMemory(memory.id, userId);
            } catch (error) {
                this.logger?.warn("Embedding failed", { memoryId: memory.id, error });
            }
        }

        return results;
    }
}