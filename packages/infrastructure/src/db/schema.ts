import {
    pgEnum,
    pgTable,
    uuid,
    text,
    timestamp,
    integer,
    jsonb,
    index,
    date,
    real,
    uniqueIndex,
    customType ,
    serial ,
} from "drizzle-orm/pg-core";

import type { AgentStreamEvent } from "@personal-agent/core";

export const messageRoleEnum = pgEnum("message_role", ["system", "user", "assistant", "tool",]);

export const agentRunStatusEnum = pgEnum("agent_run_status", ["pending", "running", "waiting_for_approval", "completed", "failed", "cancelled",]);

export const documentSourceTypeEnum = pgEnum("document_source_type", ["pdf", "txt", "markdown"],);

export const documentStatusEnum = pgEnum("document_status", ["processing", "ready", "failed"],);

export const vector384 = customType<{
    data: number[];
    driverData: string;
}>({
    dataType() {
        return "vector(384)";
    },

    toDriver(value) {
        return `[${value.join(",")}]`;
    },

    fromDriver(value) {
        return value.slice(1, -1).split(",").map(Number);
    },
});

export const users = pgTable("users", {
    id: uuid("id").defaultRandom().primaryKey(),

    displayName: text("display_name").notNull(),

    email: text("email").unique(),

    passwordHash: text("password_hash"),

    createdAt: timestamp("created_at", {
        withTimezone: true,
        mode: "date",
    })
        .defaultNow()
        .notNull(),

    updatedAt: timestamp("updated_at", {
        withTimezone: true,
        mode: "date",
    })
        .defaultNow()
        .notNull(),
});

export const authSessions = pgTable(
    "auth_sessions",
    {
        tokenHash: text("token_hash").primaryKey(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    },
    (table) => [index("auth_sessions_user_id_idx").on(table.userId)],
);

export const conversations = pgTable(
    "conversations",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, {
                onDelete: "cascade",
            }),

        title: text("title")
            .notNull()
            .default("New conversation"),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("conversations_user_id_idx").on(table.userId),
        index("conversations_updated_at_idx").on(table.updatedAt),
    ],
);

export const reminders = pgTable("reminders", {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    details: text("details"),
    dueAt: timestamp("due_at", { withTimezone: true, mode: "date" }),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => [index("reminders_user_due_idx").on(table.userId, table.dueAt), index("reminders_user_completed_idx").on(table.userId, table.completedAt)]);

export const messages = pgTable(
    "messages",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        conversationId: uuid("conversation_id")
            .notNull()
            .references(() => conversations.id, {
                onDelete: "cascade",
            }),

        role: messageRoleEnum("role").notNull(),

        content: text("content").notNull(),

        metadata: jsonb("metadata")
            .$type<Record<string, unknown>>()
            .notNull()
            .default({}),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("messages_conversation_id_idx").on(table.conversationId),
        index("messages_created_at_idx").on(table.createdAt),
    ],
);

export const agentRuns = pgTable(
    "agent_runs",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        conversationId: uuid("conversation_id")
            .notNull()
            .references(() => conversations.id, {
                onDelete: "cascade",
            }),

        status: agentRunStatusEnum("status")
            .notNull()
            .default("pending"),

        iterationCount: integer("iteration_count")
            .notNull()
            .default(0),

        toolCallCount: integer("tool_call_count")
            .notNull()
            .default(0),

        stopReason: text("stop_reason"),

        error: text("error"),

        startedAt: timestamp("started_at", {
            withTimezone: true,
            mode: "date",
        }),

        completedAt: timestamp("completed_at", {
            withTimezone: true,
            mode: "date",
        }),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("agent_runs_conversation_id_idx").on(table.conversationId),
        index("agent_runs_status_idx").on(table.status),
    ],
);

// agent run events
export const agentRunEvents = pgTable(
    "agent_run_events",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        runId: uuid("run_id")
            .notNull()
            .references(() => agentRuns.id, {
                onDelete: "cascade",
            }),

        seq: integer("seq").notNull(),

        type: text("type").notNull(),

        payload: jsonb("payload").notNull(),

        createdAt: timestamp("created_at", { withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        uniqueIndex("agent_run_events_run_seq_idx").on(
            table.runId,
            table.seq,
        ),
    ],
);

// Memory
export const memoryKindEnum = pgEnum("memory_kind", [
    "semantic",
    "episodic",
]);

export const memoryCategoryEnum = pgEnum("memory_category", [
    "profile",
    "preference",
    "skill",
    "goal",
    "project",
    "constraint",
    "fact",
]);


export const memories = pgTable(
    "memories",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, {
                onDelete: "cascade",
            }),

        kind: memoryKindEnum("kind").notNull(),

        category: memoryCategoryEnum("category").notNull(),

        content: text("content").notNull(),

        normalizedContent: text("normalized_content").notNull(),

        confidence: real("confidence").notNull(),

        importance: real("importance")
            .notNull()
            .default(0.5),

        occurredAt: date("occurred_at", {
            mode: "string",
        }),

        sourceMessageId: uuid("source_message_id")
            .references(() => messages.id, {
                onDelete: "set null",
            }),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        index("memories_user_id_idx").on(table.userId),

        index("memories_user_category_idx").on(
            table.userId,
            table.category,
        ),

        index("memories_user_kind_idx").on(
            table.userId,
            table.kind,
        ),

        uniqueIndex("memories_unique_content_idx").on(
            table.userId,
            table.kind,
            table.normalizedContent,
        ),
    ],
);


export const memoryEmbeddings = pgTable(
    "memory_embeddings",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        memoryId: uuid("memory_id").notNull().references(() => memories.id, {
            onDelete: "cascade",
        }),

        model: text("model").notNull(),

        dimensions: integer("dimensions").notNull().default(384),

        embedding: vector384("embedding").notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        uniqueIndex("memory_embeddings_memory_model_idx").on(
            table.memoryId,
            table.model,
        ),

        index("memory_embeddings_model_idx").on(table.model),
    ],
);



export const documents = pgTable(
    "documents",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        userId: uuid("user_id").notNull().references(() => users.id, {
            onDelete: "cascade",
        }),

        filename: text("filename").notNull(),

        sourceType: documentSourceTypeEnum("source_type").notNull(),

        mimeType: text("mime_type"),

        contentHash: text("content_hash").notNull(),

        status: documentStatusEnum("status").notNull().default("processing"),

        error: text("error"),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        }).defaultNow().notNull(),
    },
    (table) => [
        index("documents_user_id_idx").on(table.userId),
        uniqueIndex("documents_user_hash_idx").on(
            table.userId,
            table.contentHash,
        ),
    ],
);

export const documentChunks = pgTable(
    "document_chunks",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        documentId: uuid("document_id")
            .notNull()
            .references(() => documents.id, {
                onDelete: "cascade",
            }),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, {
                onDelete: "cascade",
            }),

        chunkIndex: integer("chunk_index").notNull(),

        content: text("content").notNull(),

        characterCount: integer("character_count").notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        }).defaultNow().notNull(),
    },
    (table) => [
        index("document_chunks_document_id_idx").on(table.documentId),
        index("document_chunks_user_id_idx").on(table.userId),
        uniqueIndex("document_chunks_document_index_idx").on(
            table.documentId,
            table.chunkIndex,
        ),
    ],
);

export const documentChunkEmbeddings = pgTable(
    "document_chunk_embeddings",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        chunkId: uuid("chunk_id")
            .notNull()
            .references(() => documentChunks.id, {
                onDelete: "cascade",
            }),

        model: text("model").notNull(),

        dimensions: integer("dimensions").notNull().default(384),

        embedding: vector384("embedding").notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date",
        }).defaultNow().notNull(),

        updatedAt: timestamp("updated_at", {
            withTimezone: true,
            mode: "date",
        }).defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("document_chunk_embeddings_chunk_model_idx").on(
            table.chunkId,
            table.model,
        ),
        index("document_chunk_embeddings_model_idx").on(table.model),
    ],
);
