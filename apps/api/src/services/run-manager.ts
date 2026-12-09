
import {
    createAgentGraph,
    createDefaultToolRegistry,
    DEFAULT_TOOL_POLICY,
    type AgentRuntimeDependencies,
} from "@personal-agent/agent-runtime";

import {
    isTerminalEvent,
    type AgentStreamEvent,
    type LLMProvider,
    type Observability,
    type RunEventStore,
    type StoredRunEvent,
} from "@personal-agent/core";

import type { createRepositories } from "@personal-agent/infrastructure";
import type { MemoryIngestionService } from "@personal-agent/memory";

type Repositories = ReturnType<typeof createRepositories>;

export type AgentRetrievers = Pick<
    AgentRuntimeDependencies,
    | "documentRetriever"
    | "memoryRetriever"
    | "documentMinSimilarity"
    | "memoryMinSimilarity"
>;

export interface RunManagerLogger {
    warn(...args: unknown[]): void;
    error(...args: unknown[]): void;
}

export interface RunManagerDependencies {
    repositories: Pick<Repositories, "messages" | "agentRuns" | "reminders">;
    runEvents: RunEventStore;
    provider: LLMProvider;
    memoryIngestion: MemoryIngestionService | null;
    retrievers: AgentRetrievers;
    logger: RunManagerLogger;
    observability?: Observability;
}

export interface RunStartInput {
    userId: string;
    conversationId: string;
    runId: string;
    userMessageId: string;
    userMessageContent: string;
}

export type RunOutcome =
    | {
    status: "completed";
    assistantResponse: string;
    iterationCount: number;
    toolCallCount: number;
}
    | { status: "cancelled" }
    | { status: "failed"; message: string };

export interface RunHandle {
    runId: string;
    /** Resolves when the run ends. Never rejects. */
    completion: Promise<RunOutcome>;
}

export interface RunStreamSink {
    send(item: StoredRunEvent): void;
    sendTransient(event: AgentStreamEvent): void;
    end(): void;
}

interface RunSubscriber {
    onEvent(item: StoredRunEvent): void;
    onTransient(event: AgentStreamEvent): void;
    onEnd(): void;
}

interface ActiveRun {
    runId: string;
    userId: string;
    controller: AbortController;
    nextSeq: number;
    subscribers: Set<RunSubscriber>;
    /** Persisting events one after another keeps them in order. Never rejects. */
    writeChain: Promise<void>;
}

export class RunManager {
    private readonly active = new Map<string, ActiveRun>();

    constructor(
        private readonly deps: RunManagerDependencies,
    ) {}

    /** Starts the run in the background. Registration is synchronous. */
    start(input: RunStartInput): RunHandle {
        const run: ActiveRun = {
            runId: input.runId,
            userId: input.userId,
            controller: new AbortController(),
            nextSeq: 1,
            subscribers: new Set(),
            writeChain: Promise.resolve(),
        };

        this.active.set(input.runId, run);

        return {
            runId: input.runId,
            completion: this.execute(input, run),
        };
    }

    /** Returns false when the run is not active (finished, unknown, or someone else's). */
    cancel(runId: string, userId: string): boolean {
        const run = this.active.get(runId);

        if (
            !run ||
            run.userId !== userId ||
            run.controller.signal.aborted
        ) {
            return false;
        }

        run.controller.abort();

        return true;
    }

    userOwnsRun(
        runId: string,
        userId: string,
    ): Promise<boolean> {
        return this.deps.runEvents.userOwnsRun(
            runId,
            userId,
        );
    }

    /**
     * Sends every stored event after `afterSeq`, then follows the run live
     * until it ends. Works for running runs, finished runs, and runs that
     * were interrupted by a server restart.
     */
    async attach(
        runId: string,
        afterSeq: number,
        sink: RunStreamSink,
    ): Promise<{ detach: () => void }> {
        const active = this.active.get(runId);

        let lastSent = afterSeq;
        let live = false;
        let runEnded = false;
        let terminalSent = false;
        let ended = false;

        const buffer: StoredRunEvent[] = [];

        const deliver = (item: StoredRunEvent): void => {
            // Skip anything already sent (events can arrive twice: DB and live).
            if (item.seq <= lastSent) {
                return;
            }

            lastSent = item.seq;

            if (isTerminalEvent(item.event)) {
                terminalSent = true;
            }

            sink.send(item);
        };

        const subscriber: RunSubscriber = {
            onEvent: (item) => {
                if (live) {
                    deliver(item);
                } else {
                    buffer.push(item);
                }
            },

            onTransient: (event) => {
                // Live-only. A client that joins late gets the full text in "done".
                if (live && !ended) {
                    sink.sendTransient(event);
                }
            },

            onEnd: () => {
                runEnded = true;

                if (live) {
                    finish();
                }
            },
        };

        const detach = (): void => {
            active?.subscribers.delete(subscriber);
        };

        const finish = (): void => {
            if (ended) {
                return;
            }

            ended = true;
            detach();
            sink.end();
        };

        // Subscribe first, so nothing emitted during replay is lost.
        active?.subscribers.add(subscriber);

        try {
            // Make sure everything emitted so far has reached the database.
            if (active) {
                await active.writeChain;
            }

            const stored = await this.deps.runEvents.listAfter(
                runId,
                afterSeq,
            );

            for (const item of stored) {
                deliver(item);
            }

            for (const item of buffer) {
                deliver(item);
            }
        } catch (error) {
            detach();
            throw error;
        }

        live = true;

        if (!terminalSent && !active) {
            // No live run and no final event stored: the server stopped mid-run.
            deliver({
                seq: lastSent + 1,
                event: {
                    type: "error",
                    message: "Run was interrupted before it finished",
                    runId,
                },
            });
        }

        if (terminalSent || runEnded || !active) {
            finish();
        }

        return { detach };
    }

    private publish(
        run: ActiveRun,
        event: AgentStreamEvent,
    ): void {

        if (event.type === "token") {
            for (const subscriber of [...run.subscribers]) {
                try {
                    subscriber.onTransient(event);
                } catch (error) {
                    console.warn({ err: error }, "Run token subscriber failed");
                }
            }

            return;
        }

        const item: StoredRunEvent = {
            seq: run.nextSeq++,
            event,
        };

        run.writeChain = run.writeChain
            .then(() =>
                this.deps.runEvents.append(
                    run.runId,
                    item.seq,
                    item.event,
                ),
            )
            .catch((error) => {
                this.deps.logger.error(
                    {
                        err: error,
                        runId: run.runId,
                        seq: item.seq,
                    },
                    "Failed to persist run event",
                );
            });

        for (const subscriber of [...run.subscribers]) {
            try {
                subscriber.onEvent(item);
            } catch (error) {
                this.deps.logger.warn(
                    {
                        err: error,
                        runId: run.runId,
                    },
                    "Run event subscriber failed",
                );
            }
        }
    }

    private safeRecordRun(input: {
        runId: string;
        status: "success" | "error" | "cancelled";
        durationMs: number;
        iterationCount: number;
        toolCallCount: number;
    }): void {
        try {
            this.deps.observability?.recordRun(input);
        } catch (error) {
            this.deps.logger.warn(
                {
                    err: error,
                    runId: input.runId,
                },
                "Failed to record agent run metrics",
            );
        }
    }

    private async markFailed(
        runId: string,
        message: string,
    ): Promise<void> {
        try {
            await this.deps.repositories.agentRuns.fail(
                runId,
                message,
            );
        } catch (error) {
            this.deps.logger.error(
                {
                    err: error,
                    runId,
                },
                "Failed to mark agent run as failed",
            );
        }
    }

    private async execute(
        input: RunStartInput,
        run: ActiveRun,
    ): Promise<RunOutcome> {
        const {
            repositories,
            provider,
            memoryIngestion,
            retrievers,
            logger,
            observability,
        } = this.deps;

        const runStartedAt = Date.now();

        let runRecorded = false;

        const recordRunOnce = (
            status: "success" | "error" | "cancelled",
            iterationCount: number,
            toolCallCount: number,
        ): void => {
            if (runRecorded) {
                return;
            }

            runRecorded = true;

            this.safeRecordRun({
                runId: input.runId,
                status,
                durationMs: Date.now() - runStartedAt,
                iterationCount,
                toolCallCount,
            });
        };

        try {
            const graph = createAgentGraph({
                provider,
                messages: repositories.messages,
                agentRuns: repositories.agentRuns,
                toolRegistry: createDefaultToolRegistry({ documentRetriever: retrievers.documentRetriever, reminders: repositories.reminders }),
                toolPolicy: DEFAULT_TOOL_POLICY,
                ...retrievers,

                signal: run.controller.signal,

                onEvent: (event) => {
                    this.publish(run, event);
                },

                observability,

                logger: {
                    warn: (message, meta) =>
                        logger.warn(
                            {
                                meta,
                                runId: run.runId,
                            },
                            message,
                        ),
                },
            });

            const result = await graph.invoke({
                userId: input.userId,
                conversationId: input.conversationId,
                runId: input.runId,
            });

            recordRunOnce(
                "success",
                result.iterationCount,
                result.toolCallCount,
            );

            if (memoryIngestion) {
                const currentUserMessage = {
                    id: input.userMessageId,
                    role: "user" as const,
                    content: input.userMessageContent,
                };

                // Profile corrections are deterministic and must be visible to
                // the next turn before this run is announced as complete.
                try {
                    await memoryIngestion.ingestExplicitProfileFacts(
                        input.userId,
                        currentUserMessage,
                    );
                } catch (error) {
                    logger.warn(
                        {
                            err: error,
                            runId: input.runId,
                        },
                        "Explicit profile memory update failed",
                    );
                }

                void memoryIngestion
                    .ingest(input.userId, [currentUserMessage])
                    .catch((error) =>
                        logger.error(
                            {
                                err: error,
                                runId: input.runId,
                            },
                            "Memory ingestion failed",
                        ),
                    );
            }

            this.publish(run, {
                type: "done",
                runId: input.runId,
                assistantResponse: result.assistantResponse,
                iterationCount: result.iterationCount,
                toolCallCount: result.toolCallCount,
            });

            return {
                status: "completed",
                assistantResponse: result.assistantResponse,
                iterationCount: result.iterationCount,
                toolCallCount: result.toolCallCount,
            };
        } catch (error) {
            if (run.controller.signal.aborted) {
                recordRunOnce("cancelled", 0, 0);

                await this.markFailed(
                    input.runId,
                    "Cancelled by user",
                );

                this.publish(run, {
                    type: "cancelled",
                    runId: input.runId,
                });

                return { status: "cancelled" };
            }

            const message =
                error instanceof Error
                    ? error.message
                    : "Unknown agent execution error";

            recordRunOnce("error", 0, 0);

            logger.error(
                {
                    err: error,
                    runId: input.runId,
                },
                "Agent execution failed",
            );

            await this.markFailed(input.runId, message);

            // The client gets a generic message. The real cause stays in the server log.
            this.publish(run, {
                type: "error",
                message: "Agent execution failed",
                runId: input.runId,
            });

            return {
                status: "failed",
                message,
            };
        } finally {
            await run.writeChain;

            for (const subscriber of [...run.subscribers]) {
                try {
                    subscriber.onEnd();
                } catch (error) {
                    logger.warn(
                        {
                            err: error,
                            runId: run.runId,
                        },
                        "Run end subscriber failed",
                    );
                }
            }

            run.subscribers.clear();
            this.active.delete(input.runId);
        }
    }
}
