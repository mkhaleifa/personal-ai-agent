
export type MemoryKind = "semantic" | "episodic";

export type MemoryCategory =
    | "profile"
    | "preference"
    | "skill"
    | "goal"
    | "project"
    | "constraint"
    | "fact";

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
    createdAt: string;
    updatedAt: string;
}

export interface MemoryFilters {
    kind?: MemoryKind;
    category?: MemoryCategory;
    limit?: number;
}

export interface UpdateMemoryInput {
    content?: string;
    confidence?: number;
    importance?: number;
    occurredAt?: string | null;
}

export type EmbeddingSyncStatus =
    | "synced"
    | "failed"
    | "not_required"
    | "not_configured";

export interface UpdateMemoryResponse {
    memory: Memory;
    embeddingSync: EmbeddingSyncStatus;
}
