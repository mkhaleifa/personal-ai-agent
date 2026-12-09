import type { AgentNode, GraphContext } from "../context.js";

export function createMarkRunningNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "run.mark_running", async () => {
        const run = await ctx.agentRuns.markRunning(state.runId);
        if (!run) throw new Error("Agent run not found");
        ctx.emit({ type: "run_started", runId: state.runId, conversationId: state.conversationId });
        return {};
    });
}
