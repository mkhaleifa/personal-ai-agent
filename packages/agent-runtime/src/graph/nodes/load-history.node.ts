import type { LLMMessage } from "@personal-agent/core";
import type { AgentNode, GraphContext } from "../context.js";
import { BASE_SYSTEM_PROMPT } from "../system-prompt.js";

export function createLoadHistoryNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "conversation.load_history", async () => {
        const rows = await ctx.messages.listByConversationId(state.conversationId, state.userId, 20);
        const history: LLMMessage[] = rows
            .filter((message) => message.role === "user" || message.role === "assistant")
            .map((message) => ({ role: message.role as "user" | "assistant", content: message.content }));
        return { messages: [{ role: "system", content: BASE_SYSTEM_PROMPT }, ...history] };
    });
}
