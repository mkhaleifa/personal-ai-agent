export type ObservationStatus =
    | "success"
    | "error"
    | "cancelled";

export interface SpanAttributes {
    [key: string]:
        | string
        | number
        | boolean
        | null
        | undefined;
}

export interface StartSpanInput {
    runId: string;
    name: string;
    attributes?: SpanAttributes;
}

export interface SpanHandle {
    end(
        status?: ObservationStatus,
        attributes?: SpanAttributes,
    ): void;
}

export interface RecordRunInput {
    runId: string;
    status: ObservationStatus;
    durationMs: number;
    iterationCount: number;
    toolCallCount: number;
}

export interface RecordLLMCallInput {
    runId: string;
    provider: string;
    model: string;
    durationMs: number;
    inputTokens: number;
    outputTokens: number;
    finishReason: string | null;
}

export interface RecordToolCallInput {
    runId: string;
    name: string;
    success: boolean;
    durationMs: number;
}

export interface Observability {
    startSpan(input: StartSpanInput): SpanHandle;

    recordRun(input: RecordRunInput): void;

    recordLLMCall(input: RecordLLMCallInput): void;

    recordToolCall(input: RecordToolCallInput): void;
}