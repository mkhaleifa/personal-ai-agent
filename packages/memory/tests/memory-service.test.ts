
import { describe, it, expect, vi } from "vitest";

import type {
    Memory,
    MemoryCandidate,
    MemoryRepository,
} from "@personal-agent/core";

import { MemoryService } from "../src/memory-service.js";

const candidate: MemoryCandidate = {
    kind: "semantic",
    category: "skill",
    content: "Uses TypeScript",
    confidence: 0.95,
    importance: 0.8,
    occurredAt: null,
    sourceMessageId: "message-1",
};

const storedMemory: Memory = {
    id: "memory-1",
    userId: "user-1",
    kind: "semantic",
    category: "skill",
    content: "Uses TypeScript",
    normalizedContent: "uses typescript",
    confidence: 0.95,
    importance: 0.8,
    occurredAt: null,
    sourceMessageId: "message-1",
    createdAt: new Date(),
    updatedAt: new Date(),
};

function createMockRepository() {
    return {
        createOrFind: vi.fn().mockResolvedValue({
            memory: storedMemory,
            created: true,
        }),

        findById: vi.fn().mockResolvedValue(storedMemory),

        listByUserId: vi.fn().mockResolvedValue([
            storedMemory,
        ]),

        update: vi.fn().mockResolvedValue(storedMemory),

        delete: vi.fn().mockResolvedValue(true),
    } satisfies MemoryRepository;
}

describe("MemoryService", () => {
    it("saves a new memory", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        const result = await service.saveCandidate(
            "user-1",
            candidate,
        );

        expect(result.action).toBe("created");

        expect(
            repository.createOrFind,
        ).toHaveBeenCalledWith({
            userId: "user-1",
            candidate,
            normalizedContent: "uses typescript",
        });
    });

    it("detects an existing duplicate", async () => {
        const repository = createMockRepository();

        repository.createOrFind.mockResolvedValue({
            memory: storedMemory,
            created: false,
        });

        const service = new MemoryService(repository);

        const result = await service.saveCandidate(
            "user-1",
            candidate,
        );

        expect(result.action).toBe("duplicate");
    });

    it("saves multiple candidates", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        const result = await service.saveCandidates(
            "user-1",
            [candidate, candidate],
        );

        expect(result).toHaveLength(2);
        expect(repository.createOrFind).toHaveBeenCalledTimes(2);
    });

    it("lists user memories", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        const result = await service.listMemories(
            "user-1",
        );

        expect(result).toHaveLength(1);

        expect(
            repository.listByUserId,
        ).toHaveBeenCalledWith("user-1", undefined);
    });

    it("gets a memory by ID and user ID", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        const result = await service.getMemory(
            "user-1",
            "memory-1",
        );

        expect(result?.id).toBe("memory-1");

        expect(repository.findById).toHaveBeenCalledWith(
            "memory-1",
            "user-1",
        );
    });

    it("updates a memory and normalizes its content", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        await service.updateMemory(
            "user-1",
            "memory-1",
            {
                content: "  Uses   TypeScript! ",
                importance: 0.9,
            },
        );

        expect(repository.update).toHaveBeenCalledWith(
            "memory-1",
            "user-1",
            {
                content: "Uses   TypeScript!",
                importance: 0.9,
                normalizedContent: "uses typescript",
            },
        );
    });

    it("rejects invalid importance", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        await expect(
            service.updateMemory(
                "user-1",
                "memory-1",
                {
                    importance: 2,
                },
            ),
        ).rejects.toThrow();

        expect(repository.update).not.toHaveBeenCalled();
    });

    it("rejects an empty update", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        await expect(
            service.updateMemory(
                "user-1",
                "memory-1",
                {},
            ),
        ).rejects.toThrow();
    });

    it("deletes a memory", async () => {
        const repository = createMockRepository();
        const service = new MemoryService(repository);

        const result = await service.deleteMemory(
            "user-1",
            "memory-1",
        );

        expect(result).toBe(true);

        expect(repository.delete).toHaveBeenCalledWith(
            "memory-1",
            "user-1",
        );
    });
});
