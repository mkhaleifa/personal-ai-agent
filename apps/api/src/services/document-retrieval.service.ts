import type {
    EmbeddingProvider,
    DocumentRepository,
    SimilarDocumentChunk,
} from "@personal-agent/core";

export interface DocumentRetrievalOptions {
    limit?: number;
    minSimilarity?: number;
}

export interface DocumentRetrievalDependencies {
    documents: DocumentRepository;
    embeddingProvider: EmbeddingProvider;
}

export class DocumentRetrievalService {
    constructor(
        private readonly dependencies: DocumentRetrievalDependencies,
    ) {}

    async retrieve(
        userId: string,
        query: string,
        options: DocumentRetrievalOptions = {},
    ): Promise<SimilarDocumentChunk[]> {
        if (!userId.trim()) {
            throw new Error("userId is required");
        }

        const normalizedQuery = query.trim();
        if (!normalizedQuery) {
            throw new Error("Query cannot be empty");
        }

        if (normalizedQuery.length > 10_000) {
            throw new Error("Query is too long");
        }

        const limit = options.limit ?? 5;
        const minSimilarity = options.minSimilarity ?? 0.30;
        if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
            throw new Error("limit must be between 1 and 50");
        }

        if (!Number.isFinite(minSimilarity) || minSimilarity < 0 || minSimilarity > 1) {
            throw new Error("minSimilarity must be between 0 and 1");
        }

        const { documents, embeddingProvider } = this.dependencies;
        const embedding = await embeddingProvider.embed(
            normalizedQuery,
        );

        if (embedding.length !== embeddingProvider.dimensions) {
            throw new Error("Embedding dimension mismatch");
        }

        if (!embedding.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }

        return documents.searchSimilar({
            userId,
            model: embeddingProvider.model,
            embedding,
            limit,
            minSimilarity,
        });
    }
}
