
import { describe, expect, it, vi } from "vitest";

import type {
    EmbeddingProvider,
    MemoryEmbeddingRepository,
    SimilarMemory,
} from "@personal-agent/core";

import { MemoryRetrievalService } from
        "../src/memory-retrieval-service.js";

const retrievedMemory: SimilarMemory = {
    memory: {
        id: "memory-1",
        userId: "user-1",
        kind: "semantic",
        category: "skill",
        content: "I use TypeScript for backend development",
        normalizedContent: "i use typescript for backend development",
        confidence: 0.95,
        importance: 0.9,
        occurredAt: null,
        sourceMessageId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
    },
    similarity: 0.91,
};

function createDependencies() {
    const provider: EmbeddingProvider = {
        name: "fake-provider",
        model: "test-model",
        dimensions: 3,
        embed: vi.fn().mockResolvedValue([0.1, 0.2, 0.3]),
    };

    const embeddings = {
        searchSimilar: vi.fn().mockResolvedValue([retrievedMemory]),
    } as unknown as MemoryEmbeddingRepository;

    const service = new MemoryRetrievalService({
        provider,
        embeddings,
    });

    return { provider, embeddings, service };
}

describe("MemoryRetrievalService", () => {
    it("converts a question into an embedding and retrieves memories", async () => {
        const { service, provider, embeddings } = createDependencies();

        const results = await service.retrieve(
            "user-1",
            "What programming language do I use?",
        );

        expect(provider.embed).toHaveBeenCalledWith(
            "What programming language do I use?",
        );

        expect(embeddings.searchSimilar).toHaveBeenCalledWith({
            userId: "user-1",
            model: "test-model",
            embedding: [0.1, 0.2, 0.3],
            limit: 5,
            minSimilarity: 0.65,
            kind: undefined,
            category: undefined,
        });

        expect(results).toEqual([retrievedMemory]);
    });

    it("passes category and kind filters", async () => {
        const { service, embeddings } = createDependencies();

        await service.retrieve(
            "user-1",
            "What am I learning?",
            {
                kind: "semantic",
                category: "skill",
                limit: 3,
                minSimilarity: 0.7,
            },
        );

        expect(embeddings.searchSimilar).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: "semantic",
                category: "skill",
                limit: 3,
                minSimilarity: 0.7,
            }),
        );
    });

    it("rejects an empty query", async () => {
        const { service, provider } = createDependencies();

        await expect(
            service.retrieve("user-1", "  "),
        ).rejects.toThrow("Search query cannot be empty");

        expect(provider.embed).not.toHaveBeenCalled();
    });

    it("rejects an invalid limit", async () => {
        const { service } = createDependencies();

        await expect(
            service.retrieve("user-1", "Hello", { limit: 0 }),
        ).rejects.toThrow("Limit must be between 1 and 100");
    });

    it("rejects an invalid similarity threshold", async () => {
        const { service } = createDependencies();

        await expect(
            service.retrieve(
                "user-1",
                "Hello",
                { minSimilarity: 1.5 },
            ),
        ).rejects.toThrow(
            "Minimum similarity must be between 0 and 1",
        );
    });

    it("rejects vectors with incorrect dimensions", async () => {
        const { service, provider, embeddings } = createDependencies();

        vi.mocked(provider.embed).mockResolvedValue([0.1, 0.2]);

        await expect(
            service.retrieve("user-1", "Hello"),
        ).rejects.toThrow("Embedding dimensions do not match provider");

        expect(embeddings.searchSimilar).not.toHaveBeenCalled();
    });
});
