import type { AppDatabase } from "../db/client.js";

import { createUserRepository } from "./user.repository.js";
import { createConversationRepository } from "./conversation.repository.js";
import { createMessageRepository } from "./message.repository.js";
import {DrizzleAgentRunRepository} from "./agent-run.repository.js";
import {DrizzleMemoryRepository} from "./memory.repository.js";

export function createRepositories(db: AppDatabase) {
    return {
        users: createUserRepository(db),

        conversations: createConversationRepository(db),

        messages: createMessageRepository(db),

        agentRuns: new DrizzleAgentRunRepository(db),

        memories: new DrizzleMemoryRepository(db),


    };
}
export {
    DrizzleMemoryRepository,
};
