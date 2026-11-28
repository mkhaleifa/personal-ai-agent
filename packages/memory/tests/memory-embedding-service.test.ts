
import { describe, expect, it, vi } from "vitest";

import type {
    Memory,
    MemoryRepository,
    MemoryEmbeddingRepository,
    EmbeddingProvider,
} from "@personal-agent/core";

import { MemoryEmbeddingService } from
        "../src/memory-embedding-service.js";

const memory: Memory = {
    id: "memory-1",
    userId: "user-1",
    kind: "semantic",
    category: "skill",
    content: "I use TypeScript",
    normalizedContent: "i use typescript",
    confidence: 0.95,
    importance: 0.8,
    occurredAt: null,
    sourceMessageId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
};

function createDependencies() {
    const memories = {
        findById: vi.fn().mockResolvedValue(memory),
        listByUserId: vi.fn().mockResolvedValue([memory]),
    } as unknown as MemoryRepository;

    const embeddings = {
        findByMemoryId: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue(undefined),
    } as unknown as MemoryEmbeddingRepository;

    const provider: EmbeddingProvider = {
        name: "fake-provider",
        model: "test-model",
        dimensions: 3,
        embed: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
    };

    return {
        memories,
        embeddings,
        provider,
        service: new MemoryEmbeddingService({
            memories,
            embeddings,
            provider,
        }),
    };
}

describe("MemoryEmbeddingService", () => {
    it("generates and saves a memory embedding", async () => {
        const {
            service,
            embeddings,
            provider,
        } = createDependencies();

        const result = await service.embedMemory(
            "memory-1",
            "user-1",
        );

        expect(result).toEqual({
            memoryId: "memory-1",
            created: true,
        });

        expect(provider.embed).toHaveBeenCalledWith(
            "I use TypeScript",
        );

        expect(embeddings.upsert).toHaveBeenCalledWith({
            memoryId: "memory-1",
            model: "test-model",
            dimensions: 3,
            embedding: [0.1, 0.2, 0.3],
        });
    });

    it("does not generate an embedding if one already exists", async () => {
        const dependencies = createDependencies();

        vi.mocked(
            dependencies.embeddings.findByMemoryId,
        ).mockResolvedValue({
            id: "embedding-1",
            memoryId: "memory-1",
            model: "test-model",
            dimensions: 3,
            embedding: [0.1, 0.2, 0.3],
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        const result = await dependencies.service.embedMemory(
            "memory-1",
            "user-1",
        );

        expect(result.created).toBe(false);

        expect(
            dependencies.provider.embed,
        ).not.toHaveBeenCalled();

        expect(
            dependencies.embeddings.upsert,
        ).not.toHaveBeenCalled();
    });

    it("does not embed a memory belonging to another user", async () => {
        const dependencies = createDependencies();

        vi.mocked(
            dependencies.memories.findById,
        ).mockResolvedValue(null);

        await expect(
            dependencies.service.embedMemory(
                "memory-1",
                "another-user",
            ),
        ).rejects.toThrow("Memory not found");

        expect(
            dependencies.provider.embed,
        ).not.toHaveBeenCalled();
    });

    it("rejects a vector with the wrong dimensions", async () => {
        const dependencies = createDependencies();

        vi.mocked(
            dependencies.provider.embed,
        ).mockResolvedValue([0.1, 0.2]);

        await expect(
            dependencies.service.embedMemory(
                "memory-1",
                "user-1",
            ),
        ).rejects.toThrow("Expected 3 dimensions, received 2");
    });

    it("embeds all memories that do not have vectors", async () => {
        const dependencies = createDependencies();

        const result = await dependencies.service.embedUserMemories(
            "user-1",
        );

        expect(result).toEqual({
            processed: 1,
            created: 1,
            skipped: 0,
        });
    });

    it("rejects an invalid limit", async () => {
        const { service } = createDependencies();

        await expect(
            service.embedUserMemories("user-1", 0),
        ).rejects.toThrow("Limit must be between 1 and 500");
    });
});
