import type {
    LLMProvider,
    MemoryCandidate,
    MemorySourceMessage,
} from "@personal-agent/core";

import {
    memoryCandidateSchema,
    memoryExtractionEnvelopeSchema,
} from "./memory.schema.js";

import { buildMemoryExtractionPrompt } from "./memory-prompts.js";

export interface MemoryExtractorOptions {
    minConfidence?: number;
    maxCompletionTokens?: number;
    maxMemories?: number;
    maxAttempts?: number;
    now?: () => Date;
    logger?: { warn(message: string, meta?: unknown): void };
}

export interface ExtractMemoriesInput {
    messages: MemorySourceMessage[];
}

type ParseResult =
    | { ok: true; value: unknown }
    | { ok: false; error: string };

const SECRET_PATTERNS: RegExp[] = [
    /\b(sk|pk|ghp|gho|xox[abp])[-_][A-Za-z0-9_-]{16,}/i,
    /\b(password|passwd|api[ _-]?key|secret|access[ _-]?token)\b/i,
    /[A-Za-z0-9+/=_-]{40,}/,
];

export class MemoryExtractor {
    private readonly minConfidence: number;
    private readonly maxCompletionTokens: number;
    private readonly maxMemories: number;
    private readonly maxAttempts: number;
    private readonly now: () => Date;

    constructor(
        private readonly llm: LLMProvider,
        private readonly options: MemoryExtractorOptions = {},
    ) {
        this.minConfidence = options.minConfidence ?? 0.7;
        this.maxCompletionTokens = options.maxCompletionTokens ?? 2048;
        this.maxMemories = options.maxMemories ?? 10;
        this.maxAttempts = options.maxAttempts ?? 2;
        this.now = options.now ?? (() => new Date());

        if (this.minConfidence < 0 || this.minConfidence > 1) {
            throw new Error("minConfidence must be between 0 and 1");
        }
    }

    async extract(input: ExtractMemoriesInput): Promise<MemoryCandidate[]> {
        const { userMessages, llmInput } = this.buildInput(input.messages);

        // No need to call the LLM when there is no user evidence.
        if (userMessages.length === 0) {
            return [];
        }
        const conversation: Array<{
            role: "system" | "user" | "assistant";
            content: string;
        }> = [
            {
                role: "system",
                content: buildMemoryExtractionPrompt(this.now()),
            },
            { role: "user", content: JSON.stringify(llmInput) },
        ];

        for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
            const response = await this.llm.generate(conversation, {
                temperature: 0,
                maxCompletionTokens: this.maxCompletionTokens,
            });

            const parsed = this.parseJson(response.content);

            if (parsed.ok) {
                const envelope =
                    memoryExtractionEnvelopeSchema.safeParse(parsed.value);

                if (envelope.success) {
                    return this.toCandidates(
                        envelope.data.memories,
                        userMessages,
                    );
                }

                this.options.logger?.warn("Invalid extraction envelope", {
                    attempt,
                    error: envelope.error.message,
                });
                conversation.push(
                    { role: "assistant", content: response.content },
                    {
                        role: "user",
                        content:
                            'Invalid output. Return only a JSON object like {"memories": [...]}.',
                    },
                );
                continue;
            }

            this.options.logger?.warn("Malformed extraction JSON", {
                attempt,
                error: parsed.error,
            });
            conversation.push(
                { role: "assistant", content: response.content },
                {
                    role: "user",
                    content: `${parsed.error}. Return only valid JSON, with no markdown.`,
                },
            );
        }

        // Extraction is a background step: degrade gracefully, don't crash the run.
        this.options.logger?.warn("Memory extraction failed after retries");
        return [];
    }

    private buildInput(messages: MemorySourceMessage[]) {
        const userMessages: MemorySourceMessage[] = [];
        const llmInput: Array<{
            index: number;
            content: string;
            context: string | null;
        }> = [];

        let lastAssistant: string | null = null;

        for (const message of messages) {
            if (message.role === "assistant") {
                lastAssistant = message.content;
                continue;
            }

            // Only user messages can be evidence for personal memories.
            if (message.role !== "user" || message.content.trim() === "") {
                continue;
            }

            llmInput.push({
                index: userMessages.length,
                content: message.content,
                context: lastAssistant ? lastAssistant.slice(0, 300) : null,
            });
            userMessages.push(message);
            lastAssistant = null;
        }

        return { userMessages, llmInput };
    }

    private toCandidates(
        rawItems: unknown[],
        userMessages: MemorySourceMessage[],
    ): MemoryCandidate[] {
        const seen = new Set<string>();
        const result: MemoryCandidate[] = [];

        for (const raw of rawItems) {
            const item = memoryCandidateSchema.safeParse(raw);
            if (!item.success) continue;

            const candidate = item.data;

            if (candidate.confidence < this.minConfidence) continue;

            const source = userMessages[candidate.sourceMessageIndex];
            if (!source) continue;

            if (SECRET_PATTERNS.some((p) => p.test(candidate.content))) {
                continue;
            }

            const key = candidate.content
                .toLowerCase()
                .replace(/\s+/g, " ")
                .trim();
            if (seen.has(key)) continue;
            seen.add(key);

            result.push({
                kind: candidate.kind,
                category: candidate.category,
                content: candidate.content,
                confidence: candidate.confidence,
                importance: candidate.importance,
                occurredAt:
                    candidate.kind === "episodic"
                        ? (candidate.occurredAt ?? null)
                        : null,
                sourceMessageId: source.id,
            });

            if (result.length >= this.maxMemories) break;
        }

        return result;
    }

    private parseJson(content: string): ParseResult {
        let text = content
            .trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "");

        // Fallback: take the outermost {...} if the model added extra text.
        if (!text.startsWith("{")) {
            const start = text.indexOf("{");
            const end = text.lastIndexOf("}");
            if (start !== -1 && end > start) {
                text = text.slice(start, end + 1);
            }
        }

        try {
            return { ok: true, value: JSON.parse(text) };
        } catch {
            return { ok: false, error: "Output was not valid JSON" };
        }
    }
}