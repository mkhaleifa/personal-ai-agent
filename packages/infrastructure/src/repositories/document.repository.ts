import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import type { AppDatabase } from "../db/client.js";

import {
    documents,
    documentChunks,
    documentChunkEmbeddings,
} from "../db/schema.js";

import type {
    SearchDocumentChunksInput,
    SimilarDocumentChunk,
    DocumentRepository,
    CreateDocumentInput,
    CreateDocumentChunkInput,
    SaveDocumentChunkEmbeddingInput,
    DocumentStatus,
    DocumentChunkRecord
} from "@personal-agent/core";

export class DrizzleDocumentRepository implements DocumentRepository {
    constructor(private readonly db: AppDatabase) {}

    async findByContentHash(userId: string, contentHash: string) {
        const [document] = await this.db
            .select()
            .from(documents)
            .where(
                and(
                    eq(documents.userId, userId),
                    eq(documents.contentHash, contentHash),
                ),
            )
            .limit(1);

        return document ?? null;
    }

    async createDocument(input: CreateDocumentInput) {
        const [document] = await this.db
            .insert(documents)
            .values(input)
            .returning();

        if (!document) {
            throw new Error("Failed to create document");
        }

        return document;
    }

    async createChunks(inputs: CreateDocumentChunkInput[]) {
        if (inputs.length === 0) {
            return [];
        }

        return this.db
            .insert(documentChunks)
            .values(inputs)
            .returning();
    }

    async saveChunkEmbedding(
        input: SaveDocumentChunkEmbeddingInput,
    ): Promise<void> {
        await this.db
            .insert(documentChunkEmbeddings)
            .values({
                chunkId: input.chunkId,
                model: input.model,
                dimensions: input.dimensions,
                embedding: input.embedding,
            })
            .onConflictDoUpdate({
                target: [
                    documentChunkEmbeddings.chunkId,
                    documentChunkEmbeddings.model,
                ],
                set: {
                    dimensions: input.dimensions,
                    embedding: input.embedding,
                    updatedAt: new Date(),
                },
            });
    }

    async updateStatus(
        documentId: string,
        status: DocumentStatus,
        error: string | null = null,
    ): Promise<void> {
        await this.db
            .update(documents)
            .set({
                status,
                error,
                updatedAt: new Date(),
            })
            .where(eq(documents.id, documentId));
    }


    async searchSimilar(
        input: SearchDocumentChunksInput,
    ): Promise<SimilarDocumentChunk[]> {
        if (!input.userId.trim()) {
            throw new Error("userId is required");
        }

        if (input.embedding.length !== 384) {
            throw new Error("Embedding must contain 384 dimensions");
        }

        if (!input.embedding.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }

        if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50) {
            throw new Error("limit must be between 1 and 50");
        }

        const minSimilarity = input.minSimilarity ?? 0.60;
        if (!Number.isFinite(minSimilarity) || minSimilarity < 0 || minSimilarity > 1) {
            throw new Error("minSimilarity must be between 0 and 1");
        }

        const vectorLiteral = `[${input.embedding.join(",")}]`;
        const distance = sql<number>`${documentChunkEmbeddings.embedding} <=> ${vectorLiteral}::vector `;
        const similarity = sql<number>`1 - (${distance})`;

        const rows = await this.db
            .select({
                chunk: documentChunks,
                filename: documents.filename,
                similarity,
            })
            .from(documentChunkEmbeddings)
            .innerJoin(
                documentChunks,
                eq(
                    documentChunkEmbeddings.chunkId,
                    documentChunks.id,
                ),
            )
            .innerJoin(
                documents,
                eq(documentChunks.documentId, documents.id),
            )
            .where(
                and(
                    eq(documentChunkEmbeddings.model, input.model),
                    eq(documentChunks.userId, input.userId),
                    eq(documents.userId, input.userId),
                    eq(documents.status, "ready"),
                    gte(similarity, minSimilarity),
                ),
            )
            .orderBy(
                asc(distance),
                asc(documentChunks.chunkIndex),
            )
            .limit(input.limit);

        return rows.map((row) => ({
            chunk: row.chunk,
            filename: row.filename,
            similarity: Number(row.similarity),
        }));
    }
    async listByUser(userId: string) {
        const rows = await this.db
            .select({
                document: documents,
                chunkCount: sql<number>`count(${documentChunks.id})::int`,
            })
            .from(documents)
            .leftJoin(
                documentChunks,
                eq(documentChunks.documentId, documents.id),
            )
            .where(eq(documents.userId, userId))
            .groupBy(documents.id)
            .orderBy(desc(documents.createdAt));

        return rows.map((row) => ({
            ...row.document,
            chunkCount: Number(row.chunkCount),
        }));
    }

    async findById(userId: string, documentId: string) {
        const [document] = await this.db
            .select()
            .from(documents)
            .where(
                and(
                    eq(documents.id, documentId),
                    eq(documents.userId, userId),
                ),
            )
            .limit(1);

        return document ?? null;
    }

    async findChunks(userId: string, documentId: string) {
        return this.db
            .select()
            .from(documentChunks)
            .where(
                and(
                    eq(documentChunks.documentId, documentId),
                    eq(documentChunks.userId, userId),
                ),
            )
            .orderBy(asc(documentChunks.chunkIndex));
    }

    async deleteDocument(userId: string, documentId: string) {
        const deleted = await this.db
            .delete(documents)
            .where(
                and(
                    eq(documents.id, documentId),
                    eq(documents.userId, userId),
                ),
            )
            .returning({ id: documents.id });

        return deleted.length > 0;
    }

}
