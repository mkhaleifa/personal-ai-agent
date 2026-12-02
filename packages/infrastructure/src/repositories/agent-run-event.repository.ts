import { and, asc, eq, gt } from "drizzle-orm";

import type {
    AgentStreamEvent,
    RunEventStore,
    StoredRunEvent,
} from "@personal-agent/core";

import type { AppDatabase } from "../db/client.js";

import {
    agentRunEvents,
    agentRuns,
    conversations,
} from "../db/schema.js";

export class DrizzleAgentRunEventRepository implements RunEventStore {
    constructor(private readonly db: AppDatabase) {}

    async append(
        runId: string,
        seq: number,
        event: AgentStreamEvent,
    ): Promise<void> {
        await this.db
            .insert(agentRunEvents)
            .values({
                runId,
                seq,
                type: event.type,
                payload: event,
            })
            .onConflictDoNothing({
                target: [agentRunEvents.runId, agentRunEvents.seq],
            });
    }

    async listAfter(
        runId: string,
        afterSeq: number,
    ): Promise<StoredRunEvent[]> {
        const rows = await this.db
            .select({
                seq: agentRunEvents.seq,
                payload: agentRunEvents.payload,
            })
            .from(agentRunEvents)
            .where(
                and(
                    eq(agentRunEvents.runId, runId),
                    gt(agentRunEvents.seq, afterSeq),
                ),
            )
            .orderBy(asc(agentRunEvents.seq))
            .limit(1000);

        return rows.map((row) => ({
            seq: row.seq,
            event: row.payload as AgentStreamEvent,
        }));
    }

    async userOwnsRun(runId: string, userId: string): Promise<boolean> {
        const [row] = await this.db
            .select({ id: agentRuns.id })
            .from(agentRuns)
            .innerJoin(
                conversations,
                eq(agentRuns.conversationId, conversations.id),
            )
            .where(
                and(
                    eq(agentRuns.id, runId),
                    eq(conversations.userId, userId),
                ),
            )
            .limit(1);

        return Boolean(row);
    }
}