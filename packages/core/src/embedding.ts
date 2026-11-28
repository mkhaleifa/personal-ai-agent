import type {
    Memory,
    MemoryKind,
    MemoryCategory,
} from "./memory.js";

export type EmbeddingVector = number[];

export interface EmbeddingProvider {
    readonly name: string;
    readonly model: string;
    readonly dimensions: number;

    embed(text: string): Promise<EmbeddingVector>;
}

export interface MemoryEmbedding {
    id: string;
    memoryId: string;
    model: string;
    dimensions: number;
    embedding: EmbeddingVector;
    createdAt: Date;
    updatedAt: Date;
}

export interface UpsertMemoryEmbeddingInput {
    memoryId: string;
    model: string;
    dimensions: number;
    embedding: EmbeddingVector;
}

export interface MemoryEmbeddingRepository {
    upsert(
        input: UpsertMemoryEmbeddingInput,
    ): Promise<void>;

    findByMemoryId(
        memoryId: string,
        model: string,
    ): Promise<MemoryEmbedding | null>;

    deleteByMemoryId(
        memoryId: string,
        model?: string,
    ): Promise<number>;

    searchSimilar(
        input: SearchSimilarMemoriesInput,
    ): Promise<SimilarMemory[]>;
}

export interface SearchSimilarMemoriesInput {
    userId: string;
    model: string;
    embedding: number[];
    limit: number;
    minSimilarity?: number;
    kind?: MemoryKind;
    category?: MemoryCategory;
}

export interface SimilarMemory {
    memory: Memory;
    similarity: number;
}