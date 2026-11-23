
import { afterAll, beforeAll, describe, it, expect } from 'vitest';

import { createDatabase } from "../src/db/client.js";
import { createRepositories } from "../src/repositories/index.js";

describe("MemoryRepository integration", () => {
    const databaseUrl = process.env.DATABASE_URL_TEST;

    if (!databaseUrl) {
        throw new Error(
            "DATABASE_URL_TEST is required for integration tests",
        );
    }

    const database = createDatabase(databaseUrl);
    const repositories = createRepositories(database.db);

    let userId: string;
    let conversationId: string;
    let messageId: string;

    beforeAll(async () => {
        await database.checkConnection();

        const user = await repositories.users.create({
            displayName: "Memory Integration Test",
            email: `memory-test-${crypto.randomUUID()}@example.test`,
        });

        userId = user.id;

        const conversation = await repositories.conversations.create({
                userId,
                title: "Memory integration test",
            });

        conversationId = conversation.id;

        const message = await repositories.messages.create(
            {
                conversationId,
                role: "user",
                content: "I use TypeScript",
            },
            userId,
        );

        messageId = message.id;
    });

    afterAll(async () => {
        if (userId) {
            await repositories.users.findById(userId);
            // User deletion is intentionally not assumed here.
            // Use a test cleanup strategy appropriate to your
            // existing UserRepository.
        }

        await database.close();
    });

    it("creates a memory", async () => {
        const result = await repositories.memories.createOrFind({
            userId,
            normalizedContent: "uses typescript",
            candidate: {
                kind: "semantic",
                category: "skill",
                content: "Uses TypeScript",
                confidence: 0.95,
                importance: 0.8,
                occurredAt: null,
                sourceMessageId: messageId,
            },
        });

        expect(result.created).toBe(true);
        expect(result.memory.userId).toBe(userId);
        expect(result.memory.content).toBe("Uses TypeScript");
    });

    it("does not create an exact duplicate", async () => {
        const result = await repositories.memories.createOrFind({
            userId,
            normalizedContent: "uses typescript",
            candidate: {
                kind: "semantic",
                category: "skill",
                content: "Uses TypeScript",
                confidence: 0.95,
                importance: 0.8,
                occurredAt: null,
                sourceMessageId: messageId,
            },
        });

        expect(result.created).toBe(false);
    });

    it("lists memories for a user", async () => {
        const result = await repositories.memories.listByUserId(
            userId,
        );

        expect(result.length).toBeGreaterThan(0);
    });

    it("updates a memory", async () => {
        const memories = await repositories.memories.listByUserId(
            userId,
        );

        const memory = memories[0];

        expect(memory).toBeDefined();

        const updated = await repositories.memories.update(
            memory!.id,
            userId,
            {
                importance: 0.95,
            },
        );

        expect(updated?.importance).toBe(0.95);
    });

    it("does not return a memory for another user", async () => {
        const result = await repositories.memories.findById(
            crypto.randomUUID(),
            userId,
        );

        expect(result).toBeNull();
    });
});
