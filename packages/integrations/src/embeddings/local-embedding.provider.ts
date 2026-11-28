
import { pipeline } from "@huggingface/transformers";

import type {
    EmbeddingProvider,
    EmbeddingVector,
} from "@personal-agent/core";

const MODEL_ID = "Xenova/all-MiniLM-L6-v2";
const EMBEDDING_DIMENSIONS = 384;

export class LocalEmbeddingProvider implements EmbeddingProvider {
    readonly name = "huggingface-local";
    readonly model = MODEL_ID;
    readonly dimensions = EMBEDDING_DIMENSIONS;

    private extractor: any = null;
    private loadingPromise: Promise<any> | null = null;

    private async getExtractor(): Promise<any> {
        if (this.extractor) {
            return this.extractor;
        }

        if (!this.loadingPromise) {
            this.loadingPromise = pipeline(
                "feature-extraction",
                MODEL_ID,
            );
        }

        try {
            this.extractor = await this.loadingPromise;
            return this.extractor;
        } catch (error) {
            this.loadingPromise = null;
            throw error;
        }
    }

    async embed(text: string): Promise<EmbeddingVector> {
        const normalizedText = text.trim();

        if (!normalizedText) {
            throw new Error("Cannot embed empty text");
        }

        const extractor = await this.getExtractor();

        const output = await extractor(normalizedText, {
            pooling: "mean",
            normalize: true,
        });

        const embedding = Array.from(
            output.data as Float32Array,
        );

        if (embedding.length !== this.dimensions) {
            throw new Error(
                `Expected ${this.dimensions} dimensions, ` +
                `received ${embedding.length}`,
            );
        }

        if (!embedding.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }

        return embedding;
    }
}
