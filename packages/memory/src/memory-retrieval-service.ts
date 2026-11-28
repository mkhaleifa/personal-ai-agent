
import type {
    EmbeddingProvider,
    MemoryEmbeddingRepository,
    MemoryKind,
    MemoryCategory,
    SimilarMemory,
} from "@personal-agent/core";

export interface MemoryRetrievalDependencies {
    provider: EmbeddingProvider;
    embeddings: MemoryEmbeddingRepository;
}

export interface MemoryRetrievalOptions {
    limit?: number;
    minSimilarity?: number;
    kind?: MemoryKind;
    category?: MemoryCategory;
}

export class MemoryRetrievalService {
    constructor(
        private readonly dependencies: MemoryRetrievalDependencies,
    ) {}

    async retrieve(
        userId: string,
        query: string,
        options: MemoryRetrievalOptions = {},
    ): Promise<SimilarMemory[]> {
        const normalizedQuery = query.trim();

        if (!normalizedQuery) {
            throw new Error("Search query cannot be empty");
        }

        const limit = options.limit ?? 5;
        const minSimilarity = options.minSimilarity ?? 0.65;

        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
            throw new Error("Limit must be between 1 and 100");
        }

        if (!Number.isFinite(minSimilarity) || minSimilarity < 0 || minSimilarity > 1
        ) {
            throw new Error(
                "Minimum similarity must be between 0 and 1",
            );
        }

        const { provider, embeddings } = this.dependencies;

        const queryVector = await provider.embed(normalizedQuery);

        if (queryVector.length !== provider.dimensions) {
            throw new Error("Embedding dimensions do not match provider");
        }

        return embeddings.searchSimilar({
            userId,
            model: provider.model,
            embedding: queryVector,
            limit,
            minSimilarity,
            kind: options.kind,
            category: options.category,
        });
    }
}
