import type { AgentNode, GraphContext } from "../context.js";

export function createPersistResponseNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "message.persist", async () => {
        await ctx.messages.create({ conversationId: state.conversationId, role: "assistant", content: state.assistantResponse }, state.userId);
        return {};
    });
}
