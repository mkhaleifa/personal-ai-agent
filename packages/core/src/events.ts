export type AgentStreamEvent =
    | { type: "run_started"; runId: string; conversationId: string }
    | { type: "context_retrieved"; memories: number; documents: number }
    | { type: "token"; text: string }
    | { type: "tool_start"; toolCallId: string; name: string }
    | {
    type: "tool_end";
    toolCallId: string;
    name: string;
    success: boolean;
    durationMs: number;
}
    | {
    type: "done";
    runId: string;
    assistantResponse: string;
    iterationCount: number;
    toolCallCount: number;
}
    | { type: "cancelled"; runId: string }
    | { type: "error"; message: string; runId?: string };

/** Events after which a run sends nothing more. */
export function isTerminalEvent(event: AgentStreamEvent): boolean {
    return (
        event.type === "done" ||
        event.type === "error" ||
        event.type === "cancelled"
    );
}

/** An event with its position in the run (1, 2, 3, ...). */
export interface StoredRunEvent {
    seq: number;
    event: AgentStreamEvent;
}

export interface RunEventStore {
    append(runId: string, seq: number, event: AgentStreamEvent): Promise<void>;
    listAfter(runId: string, afterSeq: number): Promise<StoredRunEvent[]>;
    userOwnsRun(runId: string, userId: string): Promise<boolean>;
}

/**
 * Formats one Server-Sent Event. The optional id lets the browser
 * (or a client) resume with the Last-Event-ID header after a disconnect.
 */
export function formatSse(event: AgentStreamEvent, id?: number): string {
    const idLine = id !== undefined ? `id: ${id}\n` : "";
    return `${idLine}event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}