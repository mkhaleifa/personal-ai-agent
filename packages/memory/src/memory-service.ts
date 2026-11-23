import { z } from "zod";
import type {
    Memory,
    MemoryCandidate,
    MemoryRepository,
    UpdateMemoryInput,
    ListMemoriesOptions,
} from "@personal-agent/core";

const updateMemorySchema = z
    .object(
        {content: z.string().trim().min(3).max(300).optional(),
        confidence: z.number().min(0).max(1).optional(),
        importance: z.number().min(0).max(1).optional(),
        occurredAt: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .nullable()
            .optional(),}).strict().refine((value) => Object.keys(value).length > 0,
        "At least one field must be provided",
    );

export interface SaveMemoryResult {
    memory: Memory;
    action: "created" | "duplicate";
}

export class MemoryService {
    constructor(
        private readonly repository: MemoryRepository,
    ) {}

    async saveCandidate(
        userId: string,
        candidate: MemoryCandidate,
    ): Promise<SaveMemoryResult> {
        const normalizedContent =
            this.normalizeContent(candidate.content);

        const result = await this.repository.createOrFind({
            userId,
            candidate,
            normalizedContent,
        });

        return {
            memory: result.memory,
            action: result.created
                ? "created"
                : "duplicate",
        };
    }

    async saveCandidates(
        userId: string,
        candidates: MemoryCandidate[],
    ): Promise<SaveMemoryResult[]> {
        const results: SaveMemoryResult[] = [];

        for (const candidate of candidates) {
            const result = await this.saveCandidate(
                userId,
                candidate,
            );

            results.push(result);
        }

        return results;
    }

    async listMemories(
        userId: string,
        options?: ListMemoriesOptions,
    ): Promise<Memory[]> {
        return this.repository.listByUserId(
            userId,
            options,
        );
    }

    async getMemory(
        userId: string,
        memoryId: string,
    ): Promise<Memory | null> {
        return this.repository.findById(
            memoryId,
            userId,
        );
    }

    async updateMemory(
        userId: string,
        memoryId: string,
        input: UpdateMemoryInput,
    ): Promise<Memory | null> {
        const validated = updateMemorySchema.parse(input);

        const updateInput: UpdateMemoryInput = {
            ...validated,
        };

        if (validated.content !== undefined) {
            updateInput.normalizedContent =
                this.normalizeContent(validated.content);
        }

        return this.repository.update(
            memoryId,
            userId,
            updateInput,
        );
    }

    async deleteMemory(
        userId: string,
        memoryId: string,
    ): Promise<boolean> {
        return this.repository.delete(
            memoryId,
            userId,
        );
    }

    private normalizeContent(content: string): string {
        return content
            .normalize("NFKC")
            .toLocaleLowerCase()
            .replace(/[^\p{L}\p{N}\s+#]/gu, " ") // keep + and # so C++, C# survive
            .replace(/\s+/g, " ")
            .trim();
    }
}
