
import type { EmbeddingVector } from "./embedding.js";

export type DocumentSourceType = "pdf" | "txt" | "markdown";

export type DocumentStatus = "processing" | "ready" | "failed";



export interface DocumentListItem extends DocumentRecord {
    chunkCount: number;
}

export interface DocumentRecord {
    id: string;
    userId: string;
    filename: string;
    sourceType: DocumentSourceType;
    mimeType: string | null;
    contentHash: string;
    status: DocumentStatus;
    error: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface DocumentChunkRecord {
    id: string;
    documentId: string;
    userId: string;
    chunkIndex: number;
    content: string;
    characterCount: number;
    createdAt: Date;
}

export interface CreateDocumentInput {
    userId: string;
    filename: string;
    sourceType: DocumentSourceType;
    mimeType: string | null;
    contentHash: string;
}

export interface CreateDocumentChunkInput {
    documentId: string;
    userId: string;
    chunkIndex: number;
    content: string;
    characterCount: number;
}

export interface SaveDocumentChunkEmbeddingInput {
    chunkId: string;
    model: string;
    dimensions: number;
    embedding: EmbeddingVector;
}

export interface DocumentRepository {
    findByContentHash(
        userId: string,
        contentHash: string,
    ): Promise<DocumentRecord | null>;

    createDocument(
        input: CreateDocumentInput,
    ): Promise<DocumentRecord>;

    createChunks(
        inputs: CreateDocumentChunkInput[],
    ): Promise<DocumentChunkRecord[]>;

    saveChunkEmbedding(
        input: SaveDocumentChunkEmbeddingInput,
    ): Promise<void>;

    updateStatus(
        documentId: string,
        status: DocumentStatus,
        error?: string | null,
    ): Promise<void>;

    searchSimilar(
        input: SearchDocumentChunksInput,
    ): Promise<SimilarDocumentChunk[]>;

    listByUser(userId: string): Promise<DocumentListItem[]>;

    findById(
        userId: string,
        documentId: string,
    ): Promise<DocumentRecord | null>;

    findChunks(
        userId: string,
        documentId: string,
    ): Promise<DocumentChunkRecord[]>;

    deleteDocument(
        userId: string,
        documentId: string,
    ): Promise<boolean>;
}


export interface SearchDocumentChunksInput {
    userId: string;
    model: string;
    embedding: number[];
    limit: number;
    minSimilarity?: number;
}

export interface SimilarDocumentChunk {
    chunk: DocumentChunkRecord;
    filename: string;
    similarity: number;
}

