import {
    and,
    desc,
    eq,
} from "drizzle-orm";

import type {
    CreateMemoryRecordInput,
    CreateMemoryRecordResult,
    ListMemoriesOptions,
    Memory,
    MemoryRepository as MemoryRepositoryContract,
    UpdateMemoryInput,
} from "@personal-agent/core";

import type { AppDatabase } from "../db/client.js";

import {
    memories,
    messages,
    conversations,
} from "../db/schema.js";

export class DrizzleMemoryRepository
    implements MemoryRepositoryContract
{
    constructor(
        private readonly db: AppDatabase,
    ) {}

    async createOrFind(
        input: CreateMemoryRecordInput,
    ): Promise<CreateMemoryRecordResult> {
        // Make sure the source message belongs to this user.
        if (input.candidate.sourceMessageId) {
            const [source] = await this.db
                .select({
                    id: messages.id,
                })
                .from(messages)
                .innerJoin(
                    conversations,
                    eq(
                        messages.conversationId,
                        conversations.id,
                    ),
                )
                .where(
                    and(
                        eq(
                            messages.id,
                            input.candidate.sourceMessageId,
                        ),
                        eq(
                            conversations.userId,
                            input.userId,
                        ),
                    ),
                )
                .limit(1);

            if (!source) {
                throw new Error(
                    "Source message does not belong to this user",
                );
            }
        }

        // The conflict target must match the unique index exactly:
        // (user_id, kind, normalized_content). Category is intentionally
        // not part of it, because the model picks categories inconsistently.
        const [inserted] = await this.db
            .insert(memories)
            .values({
                userId: input.userId,
                kind: input.candidate.kind,
                category: input.candidate.category,
                content: input.candidate.content,
                normalizedContent: input.normalizedContent,
                confidence: input.candidate.confidence,
                importance: input.candidate.importance,
                occurredAt: input.candidate.occurredAt,
                sourceMessageId:
                input.candidate.sourceMessageId,
            })
            .onConflictDoNothing({
                target: [
                    memories.userId,
                    memories.kind,
                    memories.normalizedContent,
                ],
            })
            .returning();

        if (inserted) {
            return {
                memory: inserted,
                created: true,
            };
        }

        // A duplicate already exists. Look it up with the same
        // columns as the index (no category).
        const [existing] = await this.db
            .select()
            .from(memories)
            .where(
                and(
                    eq(memories.userId, input.userId),
                    eq(memories.kind, input.candidate.kind),
                    eq(
                        memories.normalizedContent,
                        input.normalizedContent,
                    ),
                ),
            )
            .limit(1);

        if (!existing) {
            throw new Error(
                "Memory conflict occurred but existing memory was not found",
            );
        }

        return {
            memory: existing,
            created: false,
        };
    }

    async findById(
        id: string,
        userId: string,
    ): Promise<Memory | null> {
        const [memory] = await this.db
            .select()
            .from(memories)
            .where(
                and(
                    eq(memories.id, id),
                    eq(memories.userId, userId),
                ),
            )
            .limit(1);

        return memory ?? null;
    }

    async listByUserId(
        userId: string,
        options: ListMemoriesOptions = {},
    ): Promise<Memory[]> {
        const conditions = [
            eq(memories.userId, userId),
        ];

        if (options.kind) {
            conditions.push(
                eq(memories.kind, options.kind),
            );
        }

        if (options.category) {
            conditions.push(
                eq(memories.category, options.category),
            );
        }

        return this.db
            .select()
            .from(memories)
            .where(and(...conditions))
            .orderBy(
                desc(memories.importance),
                desc(memories.updatedAt),
            )
            .limit(
                Math.min(
                    Math.max(options.limit ?? 100, 1),
                    500,
                ),
            );
    }

    async update(
        id: string,
        userId: string,
        input: UpdateMemoryInput,
    ): Promise<Memory | null> {
        const values = {
            ...(input.content !== undefined
                ? { content: input.content }
                : {}),

            ...(input.normalizedContent !== undefined
                ? {
                    normalizedContent:
                    input.normalizedContent,
                }
                : {}),

            ...(input.confidence !== undefined
                ? { confidence: input.confidence }
                : {}),

            ...(input.importance !== undefined
                ? { importance: input.importance }
                : {}),

            ...(input.occurredAt !== undefined
                ? { occurredAt: input.occurredAt }
                : {}),

            updatedAt: new Date(),
        };

        const [updated] = await this.db
            .update(memories)
            .set(values)
            .where(
                and(
                    eq(memories.id, id),
                    eq(memories.userId, userId),
                ),
            )
            .returning();

        return updated ?? null;
    }

    async delete(
        id: string,
        userId: string,
    ): Promise<boolean> {
        const deleted = await this.db
            .delete(memories)
            .where(
                and(
                    eq(memories.id, id),
                    eq(memories.userId, userId),
                ),
            )
            .returning({
                id: memories.id,
            });

        return deleted.length > 0;
    }
}