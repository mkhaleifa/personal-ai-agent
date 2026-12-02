import { randomUUID } from "node:crypto";

import type {
    Observability,
    ObservationStatus,
    RecordLLMCallInput,
    RecordRunInput,
    RecordToolCallInput,
    SpanAttributes,
    SpanHandle,
    StartSpanInput,
} from "@personal-agent/core";

import type { AgentMetrics } from "./metrics.js";
import type { StructuredLogger } from "./logger.js";

interface ObservabilityDependencies {
    metrics: AgentMetrics;
    logger: StructuredLogger;
}

export function createObservability({metrics, logger,}: ObservabilityDependencies): Observability {
    function startSpan(input: StartSpanInput): SpanHandle {
        const spanId = randomUUID();
        const startedAt = Date.now();
        let ended = false;

        logger.info("agent.span.started", {
            runId: input.runId,
            spanId,
            name: input.name,
            attributes: input.attributes ?? {},
        });

        return {
            end(
                status: ObservationStatus = "success",
                attributes: SpanAttributes = {},
            ) {
                // Prevent accidentally recording the same span twice.
                if (ended) { return; }
                ended = true;
                const durationMs = Math.max(0, Date.now() - startedAt);
                metrics.spanDuration.observe(
                    {
                        span: input.name,
                        status,
                    },
                    durationMs / 1000,
                );

                const logAttributes = {
                    runId: input.runId,
                    spanId,
                    name: input.name,
                    status,
                    durationMs,
                    attributes: {
                        ...input.attributes,
                        ...attributes,
                    },
                };

                if (status === "error") {
                    logger.error("agent.span.completed", logAttributes);
                    return;
                }

                if (status === "cancelled") {
                    logger.warn("agent.span.completed", logAttributes);
                    return;
                }

                logger.info("agent.span.completed", logAttributes);
            },
        };
    }
    function recordRun(input: RecordRunInput): void {
        metrics.agentRunsTotal.inc({
            status: input.status,
        });
        metrics.agentRunDuration.observe(
            {
                status: input.status,
            },
            Math.max(0, input.durationMs) / 1000,
        );
        logger.info("agent.run.completed", {
            runId: input.runId,
            status: input.status,
            durationMs: input.durationMs,
            iterationCount: input.iterationCount,
            toolCallCount: input.toolCallCount,
        });
    }

    function recordLLMCall(input: RecordLLMCallInput): void {
        const labels = {
            provider: input.provider,
            model: input.model,
        };

        metrics.llmRequestsTotal.inc(labels);
        metrics.llmRequestDuration.observe(
            labels,
            Math.max(0, input.durationMs) / 1000,
        );
        if (input.inputTokens > 0) {
            metrics.llmTokensTotal.inc(
                {
                    ...labels,
                    direction: "input",
                },
                input.inputTokens,
            );
        }
        if (input.outputTokens > 0) {
            metrics.llmTokensTotal.inc(
                {
                    ...labels,
                    direction: "output",
                },
                input.outputTokens,
            );
        }

        logger.info("agent.llm.completed", {
            runId: input.runId,
            provider: input.provider,
            model: input.model,
            durationMs: input.durationMs,
            inputTokens: input.inputTokens,
            outputTokens: input.outputTokens,
            finishReason: input.finishReason,
        });
    }

    function recordToolCall(input: RecordToolCallInput): void {
        metrics.toolCallsTotal.inc({
            tool: input.name,
            success: String(input.success),
        });

        metrics.toolDuration.observe(
            {
                tool: input.name,
            },
            Math.max(0, input.durationMs) / 1000,
        );

        logger.info("agent.tool.completed", {
            runId: input.runId,
            tool: input.name,
            success: input.success,
            durationMs: input.durationMs,
        });
    }

    return {
        startSpan,
        recordRun,
        recordLLMCall,
        recordToolCall,
    };
}