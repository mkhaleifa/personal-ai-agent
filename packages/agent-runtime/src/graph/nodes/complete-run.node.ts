import type { AgentNode, GraphContext } from "../context.js";

export function createCompleteRunNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "run.complete", async () => {
        const run = await ctx.agentRuns.complete(state.runId, {
            iterationCount: state.iterationCount,
            toolCallCount: state.toolCallCount,
            stopReason: state.stopReason || "completed",
        });
        if (!run) throw new Error("Failed to complete agent run");
        return {};
    });
}
