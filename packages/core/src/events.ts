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
    | { type: "error"; message: string; runId?: string };

export function formatSse(event: AgentStreamEvent): string {
    return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}