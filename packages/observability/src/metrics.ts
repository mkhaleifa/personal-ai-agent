import {Counter, Histogram, Registry, collectDefaultMetrics,} from "prom-client";

export function createMetrics() {
    const registry = new Registry();
    collectDefaultMetrics({
        register: registry,
    });

    const agentRunsTotal = new Counter({
        name: "agent_runs_total",
        help: "Total number of completed agent runs",
        labelNames: ["status"] as const,
        registers: [registry],
    });

    const agentRunDuration = new Histogram({
        name: "agent_run_duration_seconds",
        help: "Duration of completed agent runs in seconds",
        labelNames: ["status"] as const,
        buckets: [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60,],
        registers: [registry],
    });

    const llmRequestsTotal = new Counter({
        name: "agent_llm_requests_total",
        help: "Total number of LLM requests",
        labelNames: ["provider", "model"] as const,
        registers: [registry],
    });

    const llmRequestDuration = new Histogram({
        name: "agent_llm_request_duration_seconds",
        help: "LLM request duration in seconds",
        labelNames: ["provider", "model"] as const,
        buckets: [0.1, 0.5, 1, 2, 5, 10, 20, 30, 60,],
        registers: [registry],
    });

    const llmTokensTotal = new Counter({
        name: "agent_llm_tokens_total",
        help: "Total number of LLM tokens",
        labelNames: ["provider", "model", "direction"] as const,
        registers: [registry],
    });

    const toolCallsTotal = new Counter({
        name: "agent_tool_calls_total",
        help: "Total number of tool calls",
        labelNames: ["tool", "success"] as const,
        registers: [registry],
    });

    const toolDuration = new Histogram({
        name: "agent_tool_duration_seconds",
        help: "Tool execution duration in seconds",
        labelNames: ["tool"] as const,
        buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5,],
        registers: [registry],
    });

    const spanDuration = new Histogram({
        name: "agent_span_duration_seconds",
        help: "Duration of agent execution spans in seconds",
        labelNames: ["span", "status"] as const,
        buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30,],
        registers: [registry],
    });

    return {registry, agentRunsTotal, agentRunDuration, llmRequestsTotal, llmRequestDuration, llmTokensTotal, toolCallsTotal, toolDuration, spanDuration,};
}

export type AgentMetrics = ReturnType<typeof createMetrics>;