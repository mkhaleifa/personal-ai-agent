import { and, desc, eq, gte, sql,} from "drizzle-orm";

import type {
    MemoryEmbeddingRepository,
    MemoryEmbedding,
    UpsertMemoryEmbeddingInput,
    SearchSimilarMemoriesInput,
    SimilarMemory,
} from "@personal-agent/core";

import { memories } from "../db/schema.js";

import type { AppDatabase } from "../db/client.js";
import { memoryEmbeddings } from "../db/schema.js";

export class DrizzleMemoryEmbeddingRepository
    implements MemoryEmbeddingRepository {
    constructor(private readonly db: AppDatabase) {
    }

    async upsert(
        input: UpsertMemoryEmbeddingInput,
    ): Promise<void> {
        if (input.embedding.length !== input.dimensions) {
            throw new Error("Embedding dimensions do not match");
        }

        if (!input.embedding.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }

        await this.db.insert(memoryEmbeddings).values({
            memoryId: input.memoryId,
            model: input.model,
            dimensions: input.dimensions,
            embedding: input.embedding,
            updatedAt: new Date(),
        }).onConflictDoUpdate({
            target: [
                memoryEmbeddings.memoryId,
                memoryEmbeddings.model,
            ],
            set: {
                dimensions: input.dimensions,
                embedding: input.embedding,
                updatedAt: new Date(),
            },
        });
    }

    async findByMemoryId(
        memoryId: string,
        model: string,
    ): Promise<MemoryEmbedding | null> {
        const [record] = await this.db.select().from(memoryEmbeddings).where(
            and(
                eq(memoryEmbeddings.memoryId, memoryId),
                eq(memoryEmbeddings.model, model),
            ),
        )
            .limit(1);

        if (!record) {
            return null;
        }
        return {
            ...record,
            embedding: record.embedding,
        };
    }

    async deleteByMemoryId(
        memoryId: string,
        model?: string,
    ): Promise<number> {
        const condition = model
            ? and(
                eq(memoryEmbeddings.memoryId, memoryId),
                eq(memoryEmbeddings.model, model),
            )
            : eq(memoryEmbeddings.memoryId, memoryId);

        const deleted = await this.db
            .delete(memoryEmbeddings)
            .where(condition)
            .returning({id: memoryEmbeddings.id});

        return deleted.length;

    }

    async searchSimilar(
        input: SearchSimilarMemoriesInput,
    ): Promise<SimilarMemory[]> {
        if (input.embedding.length !== 384) {
            throw new Error("Expected a 384-dimensional embedding");
        }

        if (!input.embedding.every(Number.isFinite)) {
            throw new Error("Embedding contains invalid numbers");
        }

        if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 100) {
            throw new Error("Limit must be between 1 and 100");
        }

        if (input.minSimilarity !== undefined && (!Number.isFinite(input.minSimilarity) || input.minSimilarity < 0 || input.minSimilarity > 1)) {
            throw new Error("Minimum similarity must be between 0 and 1");
        }

        const vectorLiteral = `[${input.embedding.join(",")}]`;

        const distance = sql<number>`${memoryEmbeddings.embedding} <=> ${vectorLiteral}::vector`;

        const similarity = sql<number>` 1 - (${distance})`;

        const conditions = [eq(memories.userId, input.userId), eq(memoryEmbeddings.model, input.model),];

        if (input.kind) {
            conditions.push(eq(memories.kind, input.kind));
        }

        if (input.category) {
            conditions.push(eq(memories.category, input.category));
        }

        if (input.minSimilarity !== undefined) {
            conditions.push(gte(similarity, input.minSimilarity));
        }

        const rows = await this.db.select({
                id: memories.id,
                userId: memories.userId,
                kind: memories.kind,
                category: memories.category,
                content: memories.content,
                normalizedContent: memories.normalizedContent,
                confidence: memories.confidence,
                importance: memories.importance,
                occurredAt: memories.occurredAt,
                sourceMessageId: memories.sourceMessageId,
                createdAt: memories.createdAt,
                updatedAt: memories.updatedAt,
                similarity,
            })
            .from(memoryEmbeddings)
            .innerJoin(memories, eq(memoryEmbeddings.memoryId, memories.id),)
            .where(and(...conditions))
            .orderBy(
                sql`${distance}`,
                desc(memories.importance),
            )
            .limit(input.limit);

        return rows.map((row) => ({
            memory: {
                id: row.id,
                userId: row.userId,
                kind: row.kind,
                category: row.category,
                content: row.content,
                normalizedContent: row.normalizedContent,
                confidence: row.confidence,
                importance: row.importance,
                occurredAt: row.occurredAt,
                sourceMessageId: row.sourceMessageId,
                createdAt: row.createdAt,
                updatedAt: row.updatedAt,
            },
            similarity: Number(row.similarity),
        }));
    }

}