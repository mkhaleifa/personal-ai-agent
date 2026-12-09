import type { AgentStateType } from "../state.js";
import type { ToolPolicy } from "../tools/types.js";

export function getRequestedTools(state: AgentStateType) {
    const lastMessage = state.messages[state.messages.length - 1];
    return lastMessage?.role === "assistant" ? (lastMessage.toolCalls ?? []) : [];
}

export function routeAfterModel(state: AgentStateType, policy: ToolPolicy): string {
    const requests = getRequestedTools(state);
    if (!requests.length) return "persist_response";
    if (state.toolCallCount + requests.length > policy.maxToolCalls || state.iterationCount >= 6) return "tool_limit";
    return "execute_tools";
}
