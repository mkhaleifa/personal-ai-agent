import type {
    AgentRunRepository,
    AgentStreamEvent,
    DocumentRetriever,
    LLMMessage,
    LLMProvider,
    MemoryRetriever,
    MessageRepository,
    ObservationStatus,
    Observability,
    SpanHandle,
} from "@personal-agent/core";
import type { AgentStateType } from "../state.js";
import type { ToolPolicy, ToolRegistry } from "../tools/index.js";

export interface AgentRuntimeDependencies {
    provider: LLMProvider;
    messages: MessageRepository;
    agentRuns: AgentRunRepository;
    toolRegistry: ToolRegistry;
    toolPolicy: ToolPolicy;
    documentRetriever?: DocumentRetriever;
    memoryRetriever?: MemoryRetriever;
    documentMinSimilarity?: number;
    memoryMinSimilarity?: number;
    onEvent?: (event: AgentStreamEvent) => void;
    signal?: AbortSignal;
    observability?: Observability;
    logger?: { warn(message: string, meta?: unknown): void };
}

export interface GraphContext extends AgentRuntimeDependencies {
    documentMinSimilarity: number;
    memoryMinSimilarity: number;
    throwIfCancelled(): void;
    emit(event: AgentStreamEvent): void;
    startSpan(runId: string, name: string): SpanHandle | undefined;
    endSpan(span: SpanHandle | undefined, status: ObservationStatus, attributes?: Record<string, string | number | boolean | null | undefined>): void;
    observe<T>(runId: string, name: string, operation: () => Promise<T>): Promise<T>;
    recordLLMCall(input: Parameters<NonNullable<Observability["recordLLMCall"]>>[0]): void;
    recordToolCall(input: Parameters<NonNullable<Observability["recordToolCall"]>>[0]): void;
}

export type AgentNode = (state: AgentStateType) => Promise<Partial<AgentStateType>>;

export function latestUserMessage(messages: LLMMessage[]): string {
    return [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
}
