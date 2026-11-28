import {SimilarMemory} from "./embedding.js";

export type MemoryKind = "semantic" | "episodic";

export type MemoryCategory =
    | "profile"
    | "preference"
    | "skill"
    | "goal"
    | "project"
    | "constraint"
    | "fact";

export interface MemorySourceMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
}

// Candidate isn't a persisted memory until the database confirms it
export interface MemoryCandidate {
    kind: MemoryKind;
    category: MemoryCategory;
    content: string;
    confidence: number;
    importance: number;
    occurredAt: string | null;
    sourceMessageId: string;
}

/**
 * A memory permanently stored in the database.
 */
export interface Memory {
    id: string;
    userId: string;
    kind: MemoryKind;
    category: MemoryCategory;
    content: string;
    normalizedContent: string;
    confidence: number;
    importance: number;
    occurredAt: string | null;
    sourceMessageId: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateMemoryRecordInput {
    userId: string;
    candidate: MemoryCandidate;
    normalizedContent: string;
}

export interface CreateMemoryRecordResult {
    memory: Memory;
    created: boolean;
}

export interface UpdateMemoryInput {
    content?: string;
    normalizedContent?: string;
    confidence?: number;
    importance?: number;
    occurredAt?: string | null;
}

export interface ListMemoriesOptions {
    kind?: MemoryKind;
    category?: MemoryCategory;
    limit?: number;
}

export interface MemoryRepository {
    createOrFind(
        input: CreateMemoryRecordInput,
    ): Promise<CreateMemoryRecordResult>;

    findById(
        id: string,
        userId: string,
    ): Promise<Memory | null>;

    listByUserId(
        userId: string,
        options?: ListMemoriesOptions,
    ): Promise<Memory[]>;

    update(
        id: string,
        userId: string,
        input: UpdateMemoryInput,
    ): Promise<Memory | null>;

    delete(
        id: string,
        userId: string,
    ): Promise<boolean>;
}

export interface MemoryRetriever {
    retrieve(
        userId: string,
        query: string,
        options?: {
            limit?: number;
            minSimilarity?: number;
        },
    ): Promise<SimilarMemory[]>;
}