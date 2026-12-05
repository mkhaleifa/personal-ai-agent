export type DocumentSourceType = "pdf" | "txt" | "markdown";
export type DocumentStatus = "processing" | "ready" | "failed";

export interface DocumentSummary {
    id: string;
    filename: string;
    sourceType: DocumentSourceType;
    mimeType: string | null;
    status: DocumentStatus;
    error: string | null;
    chunkCount: number;
    createdAt: string;
    updatedAt: string;
}

export interface DocumentChunk {
    id: string;
    documentId: string;
    userId: string;
    chunkIndex: number;
    content: string;
    characterCount: number;
    createdAt: string;
}

export interface DocumentDetails extends DocumentSummary {
    chunks: DocumentChunk[];
}

export interface UploadDocumentResult {
    document: DocumentSummary;
    duplicate: boolean;
    chunksCreated: number;
    embeddingsCreated: number;
}
