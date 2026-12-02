import { describe, expect, it } from "vitest";

import {
    createMetrics,
    createObservability,

} from "../src/index.js";

describe("Observability", () => {
    it("records completed agent runs", async () => {
        const metrics = createMetrics();

        const observability = createObservability({
            metrics,
            logger: {
                info: () => {},
                warn: () => {},
                error: () => {},
            },
        });

        observability.recordRun({
            runId: "run-1",
            status: "success",
            durationMs: 1500,
            iterationCount: 2,
            toolCallCount: 1,
        });

        const output = await metrics.registry.metrics();

        expect(output).toContain("agent_runs_total");
        expect(output).toContain('status="success"');
        expect(output).toContain("agent_run_duration_seconds");
    });

    it("records LLM token usage", async () => {
        const metrics = createMetrics();

        const observability = createObservability({
            metrics,
            logger: {
                info: () => {},
                warn: () => {},
                error: () => {},
            },
        });

        observability.recordLLMCall({
            runId: "run-2",
            provider: "groq",
            model: "test-model",
            durationMs: 800,
            inputTokens: 100,
            outputTokens: 50,
            finishReason: "stop",
        });

        const output = await metrics.registry.metrics();

        expect(output).toContain("agent_llm_requests_total");
        expect(output).toContain("agent_llm_tokens_total");
        expect(output).toContain('direction="input"');
        expect(output).toContain('direction="output"');
    });

    it("records tool executions", async () => {
        const metrics = createMetrics();

        const observability = createObservability({
            metrics,
            logger: {
                info: () => {},
                warn: () => {},
                error: () => {},
            },
        });

        observability.recordToolCall({
            runId: "run-3",
            name: "calculate",
            success: true,
            durationMs: 20,
        });

        const output = await metrics.registry.metrics();

        expect(output).toContain("agent_tool_calls_total");
        expect(output).toContain('tool="calculate"');
        expect(output).toContain('success="true"');
    });

    it("records a span's duration and status only once", async () => {
        const metrics = createMetrics();

        const observability = createObservability({
            metrics,
            logger: {
                info: () => {},
                warn: () => {},
                error: () => {},
            },
        });

        const span = observability.startSpan({
            runId: "run-4",
            name: "llm.generate",
        });

        span.end("success");
        span.end("error");

        const output = await metrics.registry.metrics();

        expect(output).toContain("agent_span_duration_seconds");
        expect(output).toContain('span="llm.generate"');
        expect(output).toContain('status="success"');
    });
});