import { END, START, StateGraph } from "@langchain/langgraph";
import { RunCancelledError, type ObservationStatus, type SpanHandle } from "@personal-agent/core";
import { AgentState, type AgentGraph, type AgentStateType } from "./state.js";
import type { AgentRuntimeDependencies, GraphContext } from "./graph/context.js";
import { createMarkRunningNode } from "./graph/nodes/mark-running.node.js";
import { createLoadHistoryNode } from "./graph/nodes/load-history.node.js";
import { createRetrieveContextNode } from "./graph/nodes/retrieve-context.node.js";
import { createGenerateResponseNode } from "./graph/nodes/generate-response.node.js";
import { createExecuteToolsNode } from "./graph/nodes/execute-tools.node.js";
import { createToolLimitNode } from "./graph/nodes/tool-limit.node.js";
import { createPersistResponseNode } from "./graph/nodes/persist-response.node.js";
import { createCompleteRunNode } from "./graph/nodes/complete-run.node.js";
import { routeAfterModel } from "./graph/routing.js";

export type { AgentRuntimeDependencies } from "./graph/context.js";
export { isPersonalMemoryQuestion } from "./graph/question-routing.js";

export function createAgentGraph(dependencies: AgentRuntimeDependencies): AgentGraph {
    const ctx: GraphContext = {
        ...dependencies,
        documentMinSimilarity: dependencies.documentMinSimilarity ?? 0.3,
        memoryMinSimilarity: dependencies.memoryMinSimilarity ?? 0.3,
        throwIfCancelled() {
            if (dependencies.signal?.aborted) throw new RunCancelledError();
        },
        emit(event) {
            try {
                dependencies.onEvent?.(event);
            } catch (error) {
                dependencies.logger?.warn("Stream event handler failed", { type: event.type, error: String(error) });
            }
        },
        startSpan(runId, name): SpanHandle | undefined {
            try {
                return dependencies.observability?.startSpan({ runId, name });
            } catch (error) {
                dependencies.logger?.warn("Observability span start failed", { runId, name, error: String(error) });
                return undefined;
            }
        },
        endSpan(span, status: ObservationStatus, attributes) {
            try {
                span?.end(status, attributes);
            } catch (error) {
                dependencies.logger?.warn("Observability span end failed", { error: String(error) });
            }
        },
        async observe(runId, name, operation) {
            const span = ctx.startSpan(runId, name);
            try {
                const result = await operation();
                ctx.endSpan(span, "success");
                return result;
            } catch (error) {
                ctx.endSpan(span, error instanceof RunCancelledError ? "cancelled" : "error", {
                    error: error instanceof Error ? error.message : "Unknown error",
                });
                throw error;
            }
        },
        recordLLMCall(input) {
            try {
                dependencies.observability?.recordLLMCall(input);
            } catch (error) {
                dependencies.logger?.warn("Failed to record LLM metrics", { runId: input.runId, error: String(error) });
            }
        },
        recordToolCall(input) {
            try {
                dependencies.observability?.recordToolCall(input);
            } catch (error) {
                dependencies.logger?.warn("Failed to record tool metrics", { runId: input.runId, tool: input.name, error: String(error) });
            }
        },
    };

    const guard = <T,>(node: (state: AgentStateType) => Promise<T>) => async (state: AgentStateType): Promise<T> => {
        ctx.throwIfCancelled();
        return node(state);
    };

    const graph = new StateGraph(AgentState)
        .addNode("mark_running", guard(createMarkRunningNode(ctx)))
        .addNode("load_history", guard(createLoadHistoryNode(ctx)))
        .addNode("retrieve_context", guard(createRetrieveContextNode(ctx)))
        .addNode("generate_response", guard(createGenerateResponseNode(ctx)))
        .addNode("execute_tools", guard(createExecuteToolsNode(ctx)))
        .addNode("tool_limit", guard(createToolLimitNode()))
        .addNode("persist_response", guard(createPersistResponseNode(ctx)))
        .addNode("complete_run", guard(createCompleteRunNode(ctx)))
        .addEdge(START, "mark_running")
        .addEdge("mark_running", "load_history")
        .addEdge("load_history", "retrieve_context")
        .addEdge("retrieve_context", "generate_response")
        .addConditionalEdges("generate_response", (state) => routeAfterModel(state, ctx.toolPolicy), {
            execute_tools: "execute_tools",
            persist_response: "persist_response",
            tool_limit: "tool_limit",
        })
        .addEdge("execute_tools", "generate_response")
        .addEdge("tool_limit", "persist_response")
        .addEdge("persist_response", "complete_run")
        .addEdge("complete_run", END)
        .compile();

    return graph as unknown as AgentGraph;
}
