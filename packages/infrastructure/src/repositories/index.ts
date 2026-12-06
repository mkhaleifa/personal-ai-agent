import type { AppDatabase } from "../db/client.js";

import { createUserRepository } from "./user.repository.js";
import { createReminderRepository } from "./reminder.repository.js";
import { createConversationRepository } from "./conversation.repository.js";
import { createMessageRepository } from "./message.repository.js";
import {DrizzleAgentRunRepository} from "./agent-run.repository.js";
import {DrizzleMemoryRepository} from "./memory.repository.js";
import {DrizzleMemoryEmbeddingRepository} from "./memory-embedding.repository.js";
import { DrizzleDocumentRepository } from "./document.repository.js";
import { DrizzleAgentRunEventRepository } from "./agent-run-event.repository.js";
export function createRepositories(db: AppDatabase) {
    return {
        users: createUserRepository(db),

        reminders: createReminderRepository(db),

        conversations: createConversationRepository(db),

        messages: createMessageRepository(db),

        agentRuns: new DrizzleAgentRunRepository(db),

        agentRunEvents: new DrizzleAgentRunEventRepository(db),

        memories: new DrizzleMemoryRepository(db),

        memoryEmbeddings: new DrizzleMemoryEmbeddingRepository(db),

        documents: new DrizzleDocumentRepository(db),

    };
}
export {DrizzleMemoryRepository,};

export { DrizzleDocumentRepository } from "./document.repository.js";
