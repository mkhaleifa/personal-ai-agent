
import { describe, expect, it, vi } from "vitest";

import { DocumentRetrievalService } from "./document-retrieval.service.js";

describe("DocumentRetrievalService", () => {
    it("embeds the query and searches for matching chunks", async () => {
        const embed = vi.fn().mockResolvedValue(
            Array(384).fill(0.1),
        );

        const searchSimilar = vi.fn().mockResolvedValue([]);

        const service = new DocumentRetrievalService({
            embeddingProvider: {
                name: "fake",
                model: "fake-model",
                dimensions: 384,
                embed,
            },
            documents: {
                searchSimilar,
            } as never,
        });

        const result = await service.retrieve(
            "user-1",
            "What is RAG?",
        );

        expect(result).toEqual([]);
        expect(embed).toHaveBeenCalledWith("What is RAG?");

        expect(searchSimilar).toHaveBeenCalledWith({
            userId: "user-1",
            model: "fake-model",
            embedding: Array(384).fill(0.1),
            limit: 5,
            minSimilarity: 0.6,
        });
    });

    it("rejects an empty query", async () => {
        const service = new DocumentRetrievalService({
            embeddingProvider: {
                name: "fake",
                model: "fake-model",
                dimensions: 384,
                embed: vi.fn(),
            },
            documents: {
                searchSimilar: vi.fn(),
            } as never,
        });

        await expect(
            service.retrieve("user-1", "   "),
        ).rejects.toThrow("Query cannot be empty");
    });

    it("rejects an embedding with the wrong dimensions", async () => {
        const service = new DocumentRetrievalService({
            embeddingProvider: {
                name: "fake",
                model: "fake-model",
                dimensions: 384,
                embed: vi.fn().mockResolvedValue([0.1, 0.2]),
            },
            documents: {
                searchSimilar: vi.fn(),
            } as never,
        });

        await expect(
            service.retrieve("user-1", "What is RAG?"),
        ).rejects.toThrow("Embedding dimension mismatch");
    });
});
