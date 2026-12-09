import type { LLMMessage } from "@personal-agent/core";
import { latestUserMessage, type AgentNode, type GraphContext } from "../context.js";
import { isPersonalMemoryQuestion } from "../question-routing.js";

export function createGenerateResponseNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "llm.generate", async () => {
        const startedAt = Date.now();
        const personal = isPersonalMemoryQuestion(latestUserMessage(state.messages));
        const allowedTools = personal
            ? ctx.toolPolicy.allowedTools.filter((name) => name !== "search_web")
            : ctx.toolPolicy.allowedTools;
        const response = await ctx.provider.generate(state.messages, {
            temperature: 0.2,
            maxCompletionTokens: 1024,
            tools: ctx.toolRegistry.getDefinitions(allowedTools),
            onToken: (text) => ctx.emit({ type: "token", text }),
            signal: ctx.signal,
        });
        ctx.recordLLMCall({
            runId: state.runId,
            provider: response.provider,
            model: response.model,
            durationMs: Date.now() - startedAt,
            inputTokens: response.usage?.inputTokens ?? 0,
            outputTokens: response.usage?.outputTokens ?? 0,
            finishReason: response.finishReason,
        });

        const toolCalls = response.toolCalls ?? [];
        if (toolCalls.length) {
            const assistantToolMessage: LLMMessage = { role: "assistant", content: response.content || null, toolCalls };
            return { messages: [...state.messages, assistantToolMessage], iterationCount: state.iterationCount + 1 };
        }
        if (!response.content.trim()) throw new Error("The model returned an empty response");
        return {
            messages: [...state.messages, { role: "assistant", content: response.content }],
            assistantResponse: response.content,
            iterationCount: state.iterationCount + 1,
        };
    });
}
