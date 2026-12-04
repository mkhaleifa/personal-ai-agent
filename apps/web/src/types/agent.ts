export type AgentStreamEvent =
    | {
    type: "run_started";
    runId: string;
    conversationId: string;
}
    | {
    type: "context_retrieved";
    memories: number;
    documents: number;
}
    | {
    type: "token";
    text: string;
}
    | {
    type: "tool_start";
    toolCallId: string;
    name: string;
}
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
    | {
    type: "cancelled";
    runId: string;
}
    | {
    type: "error";
    message: string;
    runId?: string;
};

export interface ToolActivity {
    toolCallId: string;
    name: string;
    status: "running" | "success" | "failed";
    durationMs?: number;
}

export interface RetrievedContext {
    memories: number;
    documents: number;
}

export type AgentRunStatus =
    | "idle"
    | "connecting"
    | "streaming"
    | "cancelling"
    | "completed"
    | "cancelled"
    | "error";

export interface PendingMessages {
    user: {
        id: string;
        role: "user";
        content: string;
        createdAt: string;
    };
    assistantContent: string;
}