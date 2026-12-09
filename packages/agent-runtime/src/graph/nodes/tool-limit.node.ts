import type { AgentNode } from "../context.js";

export const createToolLimitNode = (): AgentNode => async () => ({
    assistantResponse: "I reached the tool execution limit for this request. Please simplify your request or try a smaller task.",
    stopReason: "tool_limit",
});
