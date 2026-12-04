import Groq from "groq-sdk";

import type {
    LLMMessage,
    LLMGenerationOptions,
    LLMProvider,
    LLMResponse,
    LLMToolCall,
} from "@personal-agent/core";

export interface GroqProviderOptions {
    apiKey: string;
    model?: string;
}

interface GroqUsageLike {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
}

// Usage arrives on the last stream chunk, either as `usage` or `x_groq.usage`.
interface StreamChunkExtras {
    usage?: GroqUsageLike | null;
    x_groq?: { usage?: GroqUsageLike | null } | null;
}

function toUsage(raw: GroqUsageLike | null | undefined): LLMResponse["usage"] {
    if (!raw) return null;

    const inputTokens = raw.prompt_tokens ?? 0;
    const outputTokens = raw.completion_tokens ?? 0;

    return {
        inputTokens,
        outputTokens,
        totalTokens: raw.total_tokens ?? inputTokens + outputTokens,
    };
}

export class GroqProvider implements LLMProvider {
    readonly name = "groq";

    private readonly client: Groq;
    private readonly model: string;

    constructor(options: GroqProviderOptions) {
        if (!options.apiKey.trim()) {
            throw new Error("Groq API key is required");
        }

        this.client = new Groq({
            apiKey: options.apiKey,
        });

        this.model =
            options.model ?? "openai/gpt-oss-20b";
    }

    async generate(
        messages: readonly LLMMessage[],
        options: LLMGenerationOptions = {}
    ): Promise<LLMResponse> {
        if (messages.length === 0) {
            throw new Error("At least one message is required");
        }

        const groqMessages = messages.map((message) => {
            if (message.role === "tool") {
                if (!message.toolCallId || !message.name) {
                    throw new Error(
                        "Tool messages require toolCallId and name"
                    );
                }

                return {
                    role: "tool" as const,
                    tool_call_id: message.toolCallId,
                    name: message.name,
                    content: message.content ?? "",
                };
            }

            if (message.role === "assistant" && message.toolCalls) {
                return {
                    role: "assistant" as const,
                    content: message.content,
                    tool_calls: message.toolCalls.map((toolCall) => ({
                        id: toolCall.id,
                        type: "function" as const,
                        function: {
                            name: toolCall.name,
                            arguments: toolCall.arguments,
                        },
                    })),
                };
            }

            if (
                message.role === "system" ||
                message.role === "user" ||
                message.role === "assistant"
            ) {
                return {
                    role: message.role,
                    content: message.content ?? "",
                };
            }

            throw new Error("Unsupported LLM message role");
        });

        const params = {
            model: this.model,
            messages: groqMessages,

            temperature: options.temperature ?? 0.2,

            max_completion_tokens:
                options.maxCompletionTokens ?? 1024,

            ...(options.tools?.length
                ? {
                    tools: options.tools,
                    tool_choice: "auto" as const,
                    parallel_tool_calls: false,
                }
                : {}),
        };

        const requestOptions = options.signal
            ? { signal: options.signal }
            : undefined;

        // ---------- Streaming path ----------
        if (options.onToken) {
            const stream = await this.client.chat.completions.create(
                { ...params, stream: true as const },
                requestOptions,
            );

            let id = "";
            let model = this.model;
            let content = "";
            let finishReason: string | null = null;
            let usage: LLMResponse["usage"] = null;

            // Tool calls arrive in pieces, keyed by their index.
            const toolCallParts = new Map<
                number,
                { id: string; name: string; arguments: string }
            >();

            for await (const chunk of stream) {
                id = chunk.id || id;
                model = chunk.model || model;

                const extras = chunk as unknown as StreamChunkExtras;
                const rawUsage = extras.usage ?? extras.x_groq?.usage;

                if (rawUsage) {
                    usage = toUsage(rawUsage);
                }

                const choice = chunk.choices[0];

                if (!choice) continue;

                const delta = choice.delta;

                if (delta?.content) {
                    content += delta.content;
                    options.onToken(delta.content);
                }

                for (const part of delta?.tool_calls ?? []) {
                    const existing = toolCallParts.get(part.index) ?? {
                        id: "",
                        name: "",
                        arguments: "",
                    };

                    if (part.id) existing.id = part.id;

                    if (part.function?.name && !existing.name) {
                        existing.name = part.function.name;
                    }

                    if (part.function?.arguments) {
                        existing.arguments += part.function.arguments;
                    }

                    toolCallParts.set(part.index, existing);
                }

                if (choice.finish_reason) {
                    finishReason = choice.finish_reason;
                }
            }

            const toolCalls: LLMToolCall[] = [...toolCallParts.entries()]
                .sort(([a], [b]) => a - b)
                .filter(([, part]) => part.name)
                .map(([index, part]) => ({
                    id: part.id || `call_${index}`,
                    name: part.name,
                    arguments: part.arguments || "{}",
                }));

            return {
                id,
                provider: this.name,
                model,
                content,
                finishReason,
                usage,
                toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
            };
        }

        // ---------- Normal path (unchanged) ----------
        const completion =
            await this.client.chat.completions.create(
                params,
                requestOptions,
            );

        const choice = completion.choices[0];

        if (!choice) {
            throw new Error("Groq returned an empty completion");
        }

        const content = choice.message.content ?? "";

        const toolCalls =
            choice.message.tool_calls?.map((toolCall) => ({
                id: toolCall.id,
                name: toolCall.function.name,
                arguments: toolCall.function.arguments,
            }));

        return {
            id: completion.id,
            provider: this.name,
            model: completion.model,
            content,
            finishReason: choice.finish_reason,
            usage: toUsage(completion.usage),
            toolCalls,
        };
    }
}