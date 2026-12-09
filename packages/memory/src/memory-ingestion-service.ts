import type { MemorySourceMessage } from "@personal-agent/core";
import type { MemoryExtractor } from "./memory-extractor.js";
import type { MemoryService, SaveMemoryResult } from "./memory-service.js";
import type { MemoryEmbeddingService } from "./memory-embedding-service.js";

const NAME_CORRECTION_PATTERNS = [
    /\bmy\s+(?:new\s+)?name\s+is\s+(.+?)\s*[.!?]*$/iu,
    /\bmy\s+name\s+has\s+changed\s+to\s+(.+?)\s*[.!?]*$/iu,
    /\bchange\s+my\s+name\s+to\s+(.+?)\s*[.!?]*$/iu,
    /\bcall\s+me\s+(.+?)\s*[.!?]*$/iu,
    /\bi\s+go\s+by\s+(.+?)\s*[.!?]*$/iu,
    /(?:اسمي(?:\s+الجديد)?|ناديني)\s+(.+?)\s*[.!؟]*$/u,
];

/** Extracts only direct name statements, avoiding guesses from ordinary chat. */
export function extractExplicitName(content: string): string | null {
    for (const pattern of NAME_CORRECTION_PATTERNS) {
        const match = content.trim().match(pattern);
        const name = match?.[1]
            ?.replace(/^[\s"'“”‘’]+|[\s"'“”‘’.,!?؟]+$/gu, "")
            .trim();

        if (name && name.length <= 80 && !/[\r\n]/u.test(name)) {
            return name;
        }
    }

    return null;
}

export class MemoryIngestionService {
    private readonly userQueues = new Map<string, Promise<void>>();

    constructor(
        private readonly extractor: MemoryExtractor,
        private readonly memories: MemoryService,
        private readonly embeddings: MemoryEmbeddingService,
        private readonly logger?: { warn(message: string, meta?: unknown): void },
    ) {}

    /** Persist explicit profile corrections before the run is reported complete. */
    async ingestExplicitProfileFacts(
        userId: string,
        message: MemorySourceMessage,
    ): Promise<SaveMemoryResult[]> {
        if (message.role !== "user") return [];

        const name = extractExplicitName(message.content);
        if (!name) return [];

        return this.serializeForUser(userId, async () => {
            const result = await this.memories.saveCandidate(userId, {
                kind: "semantic",
                category: "profile",
                content: `User's name is ${name}`,
                confidence: 1,
                importance: 1,
                occurredAt: null,
                sourceMessageId: message.id,
            });

            const profileMemories = await this.memories.listMemories(userId, {
                category: "profile",
                limit: 500,
            });

            for (const memory of profileMemories) {
                if (
                    memory.id !== result.memory.id &&
                    /^user(?:'s)? name is\s+/iu.test(memory.content)
                ) {
                    await this.memories.deleteMemory(userId, memory.id);
                }
            }

            try {
                await this.embeddings.embedMemory(result.memory.id, userId);
            } catch (error) {
                this.logger?.warn("Embedding failed", {
                    memoryId: result.memory.id,
                    error,
                });
            }

            return [result];
        });
    }

    async ingest(
        userId: string,
        messages: MemorySourceMessage[],
    ): Promise<SaveMemoryResult[]> {
        return this.serializeForUser(userId, async () => {
            const candidates = await this.extractor.extract({ messages });

            if (candidates.length === 0) return [];

            const results = await this.memories.saveCandidates(userId, candidates);

            for (const { memory } of results) {
                try {
                    await this.embeddings.embedMemory(memory.id, userId);
                } catch (error) {
                    this.logger?.warn("Embedding failed", { memoryId: memory.id, error });
                }
            }

            return results;
        });
    }

    private async serializeForUser<T>(
        userId: string,
        operation: () => Promise<T>,
    ): Promise<T> {
        const previous = this.userQueues.get(userId) ?? Promise.resolve();
        let release!: () => void;
        const current = new Promise<void>((resolve) => {
            release = resolve;
        });
        this.userQueues.set(userId, current);

        await previous;
        try {
            return await operation();
        } finally {
            release();
            if (this.userQueues.get(userId) === current) {
                this.userQueues.delete(userId);
            }
        }
    }
}
