
import type {
    EmbeddingProvider,
    MemoryRepository,
    MemoryEmbeddingRepository,
} from "@personal-agent/core";

export interface MemoryEmbeddingServiceDependencies {
    memories: MemoryRepository;
    embeddings: MemoryEmbeddingRepository;
    provider: EmbeddingProvider;
}

export class MemoryEmbeddingService {
    constructor(
        private readonly dependencies:
        MemoryEmbeddingServiceDependencies,
    ) {}

    async refreshMemoryEmbedding(
        memoryId: string,
        userId: string,
    ): Promise<{ memoryId: string; created: boolean }> {
        const { embeddings, provider } = this.dependencies;

        // Remove the old vector for the active embedding model.
        await embeddings.deleteByMemoryId(
            memoryId,
            provider.model,
        );

        // Generate and save an embedding from the updated content.
        return this.embedMemory(memoryId, userId);
    }

    async embedMemory(memoryId: string, userId: string,): Promise<{ memoryId: string; created: boolean }> {
        const { memories, embeddings, provider,} = this.dependencies;
        const memory = await memories.findById(
            memoryId,
            userId,
        );
        if (!memory) {
            throw new Error("Memory not found");
        }
        const existing = await embeddings.findByMemoryId(
            memoryId,
            provider.model,
        );
        if (existing) {
            return {
                memoryId,
                created: false,
            };
        }
        const vector = await provider.embed(memory.content);
        if (vector.length !== provider.dimensions) {
            throw new Error(
                `Expected ${provider.dimensions} dimensions, ` +
                `received ${vector.length}`,
            );
        }
        if (!vector.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }
        await embeddings.upsert({
            memoryId,
            model: provider.model,
            dimensions: provider.dimensions,
            embedding: vector,
        });
        return {
            memoryId,
            created: true,
        };
    }

    async embedUserMemories(
        userId: string,
        limit = 100,
    ): Promise<{
        processed: number;
        created: number;
        skipped: number;
    }> {
        if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
            throw new Error("Limit must be between 1 and 500");
        }

        const memories = await this.dependencies.memories.listByUserId(userId, { limit });

        let created = 0;
        let skipped = 0;

        for (const memory of memories) {
            const result = await this.embedMemory(
                memory.id,
                userId,
            );

            if (result.created) {
                created++
                ;} else {
                skipped++;
            }
        }

        return {
            processed: memories.length,
            created,
            skipped,
        };
    }
}
