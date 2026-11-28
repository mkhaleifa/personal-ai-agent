import { beforeAll, describe, expect, it } from "vitest";

import { LocalEmbeddingProvider } from "../src/embeddings/local-embedding.provider.js";

describe("LocalEmbeddingProvider", () => {
    const provider = new LocalEmbeddingProvider();

    beforeAll(async () => {
        // First call downloads and loads the model.
        await provider.embed("warm up");
    }, 120_000);

    it("generates a normalized 384-dimensional embedding", async () => {
        const embedding = await provider.embed(
            "I am a backend developer using TypeScript",
        );

        expect(embedding).toHaveLength(384);
        expect(embedding.every(Number.isFinite)).toBe(true);

        const magnitude = Math.sqrt(
            embedding.reduce((sum, value) => sum + value * value, 0),
        );
        expect(magnitude).toBeCloseTo(1, 3);
    });

    it("rejects empty text", async () => {
        await expect(provider.embed("   ")).rejects.toThrow(
            "Cannot embed empty text",
        );
    });
});