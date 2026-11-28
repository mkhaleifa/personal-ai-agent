import type { DocumentRepository, EmbeddingProvider,} from "@personal-agent/core";
import {loadDocumentFile, splitText,} from "@personal-agent/integrations";

export interface DocumentIngestionDependencies {
    documents: DocumentRepository;
    embeddingProvider: EmbeddingProvider;
}

export interface DocumentIngestionResult {
    documentId: string;
    filename: string;
    chunksCreated: number;
    embeddingsCreated: number;
    duplicate: boolean;
}

export class DocumentIngestionService {
    constructor(
        private readonly dependencies: DocumentIngestionDependencies,
    ) {}

    async ingestFile(
        userId: string,
        filePath: string,
    ): Promise<DocumentIngestionResult> {
        if (!userId.trim()) {
            throw new Error("userId is required");
        }
        const {
            documents,
            embeddingProvider,
        } = this.dependencies;

        const loaded = await loadDocumentFile(filePath);
        const existing = await documents.findByContentHash(
            userId,
            loaded.contentHash,
        );
        if (existing) {
            return {
                documentId: existing.id,
                filename: existing.filename,
                chunksCreated: 0,
                embeddingsCreated: 0,
                duplicate: true,
            };
        }

        const document = await documents.createDocument({
            userId,
            filename: loaded.filename,
            sourceType: loaded.sourceType,
            mimeType: loaded.mimeType,
            contentHash: loaded.contentHash,
        });

        try {
            const chunks = splitText(loaded.text, {
                chunkSize: 1200,
                chunkOverlap: 200,
            });

            if (chunks.length === 0) {
                throw new Error("Document produced no text chunks");
            }

            if (chunks.length > 1000) {
                throw new Error(
                    "Document produced too many chunks. Maximum is 1000.",
                );
            }

            const savedChunks = await documents.createChunks(
                chunks.map((chunk) => ({
                    documentId: document.id,
                    userId,
                    chunkIndex: chunk.index,
                    content: chunk.content,
                    characterCount: chunk.characterCount,
                })),
            );

            let embeddingsCreated = 0;
            for (const chunk of savedChunks) {
                const embedding = await embeddingProvider.embed(
                    chunk.content,
                );

                if (
                    embedding.length !== embeddingProvider.dimensions
                ) {
                    throw new Error(
                        `Expected ${embeddingProvider.dimensions} embedding dimensions, received ${embedding.length}`,
                    );
                }

                if (!embedding.every(Number.isFinite)) {
                    throw new Error(
                        "Embedding contains invalid numbers",
                    );
                }

                await documents.saveChunkEmbedding({
                    chunkId: chunk.id,
                    model: embeddingProvider.model,
                    dimensions: embeddingProvider.dimensions,
                    embedding,
                });

                embeddingsCreated++;
            }

            await documents.updateStatus(
                document.id,
                "ready",
                null,
            );

            return {
                documentId: document.id,
                filename: loaded.filename,
                chunksCreated: savedChunks.length,
                embeddingsCreated,
                duplicate: false,
            };
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : "Unknown document ingestion error";

            await documents.updateStatus(
                document.id,
                "failed",
                message,
            );

            throw error;
        }
    }
}
