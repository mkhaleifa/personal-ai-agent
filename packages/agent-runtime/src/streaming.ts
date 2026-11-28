
export type AgentRuntimeEvent = | {
    type: "message.delta";
    text: string;
}
    | {
    type: "tool.started";
    toolCallId: string;
    toolName: string;
}
    | {
    type: "tool.completed";
    toolCallId: string;
    toolName: string;
    success: boolean;
    durationMs: number;
};
