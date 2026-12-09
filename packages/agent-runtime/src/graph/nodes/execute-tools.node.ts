import type { LLMMessage } from "@personal-agent/core";
import { getRequestedTools } from "../routing.js";
import { latestUserMessage, type AgentNode, type GraphContext } from "../context.js";
import { isPersonalMemoryQuestion } from "../question-routing.js";

export function createExecuteToolsNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "tools.execute", async () => {
        const requested = getRequestedTools(state);
        if (!requested.length) throw new Error("Tool execution node received no tool calls");
        const toolMessages: LLMMessage[] = [];
        const personal = isPersonalMemoryQuestion(latestUserMessage(state.messages));
        const allowedTools = personal
            ? ctx.toolPolicy.allowedTools.filter((name) => name !== "search_web")
            : ctx.toolPolicy.allowedTools;

        for (const call of requested) {
            ctx.throwIfCancelled();
            ctx.emit({ type: "tool_start", toolCallId: call.id, name: call.name });
            const span = ctx.startSpan(state.runId, `tool.${call.name}`);
            const result = await ctx.toolRegistry.execute(
                { id: call.id, name: call.name, arguments: call.arguments },
                { userId: state.userId, signal: ctx.signal ?? new AbortController().signal },
                { ...ctx.toolPolicy, allowedTools },
            );
            ctx.endSpan(span, result.success ? "success" : "error", { tool: call.name, durationMs: result.durationMs });
            ctx.recordToolCall({ runId: state.runId, name: call.name, success: result.success, durationMs: result.durationMs });
            ctx.emit({ type: "tool_end", toolCallId: call.id, name: call.name, success: result.success, durationMs: result.durationMs });
            toolMessages.push({
                role: "tool",
                toolCallId: call.id,
                name: call.name,
                content: JSON.stringify({ success: result.success, output: result.output, error: result.error, durationMs: result.durationMs }),
            });
        }

        return { messages: [...state.messages, ...toolMessages], toolCallCount: state.toolCallCount + requested.length };
    });
}
