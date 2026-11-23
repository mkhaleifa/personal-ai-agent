import { describe, expect, it, vi } from "vitest";

import type { LLMProvider, MemorySourceMessage } from "@personal-agent/core";

import {MemoryExtractor} from "../src";

type ChatMessage = { role: string; content: string };

function createFakeLLM(responses: string[]) {
    const generate = vi.fn(async (_messages: ChatMessage[], _opts?: unknown) => {
        const next = responses.shift();
        if (next === undefined) {
            throw new Error("FakeLLM: no more queued responses");
        }
        return { content: next };
    });

    return {
        llm: { generate } as unknown as LLMProvider,
        generate,
    };
}

function msg(
    id: string,
    role: "user" | "assistant" | "system",
    content: string,
): MemorySourceMessage {
    return { id, role, content } as MemorySourceMessage;
}

function memory(overrides: Record<string, unknown> = {}) {
    return {
        kind: "semantic",
        category: "skill",
        content: "User uses TypeScript",
        confidence: 0.95,
        importance: 0.7,
        occurredAt: null,
        sourceMessageIndex: 0,
        ...overrides,
    };
}

const json = (memories: unknown[]) => JSON.stringify({ memories });

const FIXED_NOW = new Date("2026-11-22T10:00:00.000Z");

function createExtractor(responses: string[], options = {}) {
    const { llm, generate } = createFakeLLM(responses);
    const warn = vi.fn();
    const extractor = new MemoryExtractor(llm, {
        now: () => FIXED_NOW,
        logger: { warn },
        ...options,
    });
    return { extractor, generate, warn };
}

// ---------- tests ----------

describe("MemoryExtractor", () => {
    describe("input handling", () => {
        it("returns [] and does not call the LLM for empty input", async () => {
            const { extractor, generate } = createExtractor([]);

            const result = await extractor.extract({ messages: [] });

            expect(result).toEqual([]);
            expect(generate).not.toHaveBeenCalled();
        });

        it("does not call the LLM when there are only assistant messages", async () => {
            const { extractor, generate } = createExtractor([]);

            const result = await extractor.extract({
                messages: [msg("a1", "assistant", "You use TypeScript, right?")],
            });

            expect(result).toEqual([]);
            expect(generate).not.toHaveBeenCalled();
        });

        it("ignores blank user messages", async () => {
            const { extractor, generate } = createExtractor([]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "   ")],
            });

            expect(result).toEqual([]);
            expect(generate).not.toHaveBeenCalled();
        });

        it("sends only user messages to the LLM, re-indexed from 0", async () => {
            const { extractor, generate } = createExtractor([json([])]);

            await extractor.extract({
                messages: [
                    msg("a1", "assistant", "Hello!"),
                    msg("u1", "user", "I use TypeScript"),
                    msg("u2", "user", "and Postgres"),
                ],
            });

            const sent = generate.mock.calls[0]![0];
            const payload = JSON.parse(sent[1]!.content);

            expect(payload).toHaveLength(2);
            expect(payload.map((m: { index: number }) => m.index)).toEqual([0, 1]);
            expect(payload.map((m: { content: string }) => m.content)).toEqual([
                "I use TypeScript",
                "and Postgres",
            ]);
        });

        it("passes the previous assistant message as context for short replies", async () => {
            const { extractor, generate } = createExtractor([json([])]);

            await extractor.extract({
                messages: [
                    msg("a1", "assistant", "Do you prefer Postgres or MySQL?"),
                    msg("u1", "user", "Postgres"),
                ],
            });

            const payload = JSON.parse(generate.mock.calls[0]![0][1]!.content);

            expect(payload[0].context).toBe("Do you prefer Postgres or MySQL?");
        });

        it("uses null context when no assistant message precedes the user message", async () => {
            const { extractor, generate } = createExtractor([json([])]);

            await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            const payload = JSON.parse(generate.mock.calls[0]![0][1]!.content);

            expect(payload[0].context).toBeNull();
        });

        it("calls the LLM with temperature 0", async () => {
            const { extractor, generate } = createExtractor([json([])]);

            await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(generate.mock.calls[0]![1]).toMatchObject({ temperature: 0 });
        });

        it("includes the injected date in the system prompt", async () => {
            const { extractor, generate } = createExtractor([json([])]);

            await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            const system = generate.mock.calls[0]![0][0]!.content;

            expect(system).toContain("2026-11-22");
        });
    });

    describe("parsing", () => {
        it("parses valid JSON and maps candidates to source message ids", async () => {
            const { extractor } = createExtractor([
                json([memory({ sourceMessageIndex: 1 })]),
            ]);

            const result = await extractor.extract({
                messages: [
                    msg("u1", "user", "hello"),
                    msg("u2", "user", "I use TypeScript"),
                ],
            });

            expect(result).toEqual([
                {
                    kind: "semantic",
                    category: "skill",
                    content: "User uses TypeScript",
                    confidence: 0.95,
                    importance: 0.7,
                    occurredAt: null,
                    sourceMessageId: "u2",
                },
            ]);
        });

        it("parses JSON wrapped in markdown code fences", async () => {
            const fenced = "```json\n" + json([memory()]) + "\n```";
            const { extractor } = createExtractor([fenced]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
        });

        it("extracts the JSON object when the model adds surrounding text", async () => {
            const noisy = `Here you go:\n${json([memory()])}\nHope that helps!`;
            const { extractor } = createExtractor([noisy]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
        });
    });

    describe("retries", () => {
        it("retries once after malformed JSON and returns the second result", async () => {
            const { extractor, generate } = createExtractor([
                "this is not json",
                json([memory()]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
            expect(generate).toHaveBeenCalledTimes(2);
        });

        it("feeds the error back to the model on retry", async () => {
            const { extractor, generate } = createExtractor([
                "not json",
                json([]),
            ]);

            await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            const retryMessages = generate.mock.calls[1]![0];
            const roles = retryMessages.map((m) => m.role);

            expect(roles).toEqual(["system", "user", "assistant", "user"]);
            expect(retryMessages[2]!.content).toBe("not json");
        });

        it("returns [] and does not throw after exhausting retries", async () => {
            const { extractor, generate, warn } = createExtractor([
                "bad",
                "still bad",
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toEqual([]);
            expect(generate).toHaveBeenCalledTimes(2);
            expect(warn).toHaveBeenCalled();
        });

        it("retries when the envelope shape is wrong", async () => {
            const { extractor, generate } = createExtractor([
                JSON.stringify({ items: [] }),
                json([memory()]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
            expect(generate).toHaveBeenCalledTimes(2);
        });

        it("respects maxAttempts", async () => {
            const { extractor, generate } = createExtractor(
                ["bad", "bad", "bad"],
                { maxAttempts: 3 },
            );

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toEqual([]);
            expect(generate).toHaveBeenCalledTimes(3);
        });
    });

    describe("filtering", () => {
        it("drops candidates below minConfidence", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({ confidence: 0.69, content: "User maybe likes Go" }),
                    memory({ confidence: 0.7, content: "User uses TypeScript" }),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result.map((r) => r.content)).toEqual(["User uses TypeScript"]);
        });

        it("respects a custom minConfidence", async () => {
            const { extractor } = createExtractor(
                [json([memory({ confidence: 0.8 })])],
                { minConfidence: 0.9 },
            );

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toEqual([]);
        });

        it("throws when minConfidence is out of range", () => {
            const { llm } = createFakeLLM([]);

            expect(() => new MemoryExtractor(llm, { minConfidence: 1.5 })).toThrow(
                "minConfidence must be between 0 and 1",
            );
            expect(() => new MemoryExtractor(llm, { minConfidence: -0.1 })).toThrow();
        });

        it("drops candidates whose sourceMessageIndex is out of range", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({ sourceMessageIndex: 5, content: "User ghost fact" }),
                    memory({ sourceMessageIndex: 0 }),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
            expect(result[0]!.sourceMessageId).toBe("u1");
        });

        it("keeps valid items when one item is invalid", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({ category: "not-a-category", content: "User bad item" }),
                    { foo: "bar" },
                    memory(),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
            expect(result[0]!.content).toBe("User uses TypeScript");
        });

        it("drops candidates with unknown extra fields (strict item schema)", async () => {
            const { extractor } = createExtractor([
                json([memory({ extra: "field" }), memory({ content: "User uses Go" })]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use Go")],
            });

            expect(result.map((r) => r.content)).toEqual(["User uses Go"]);
        });

        it("collapses duplicate candidates (case and whitespace insensitive)", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({ content: "User uses TypeScript" }),
                    memory({ content: "  user   uses typescript " }),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result).toHaveLength(1);
        });

        it("caps results at maxMemories", async () => {
            const many = Array.from({ length: 15 }, (_, i) =>
                memory({ content: `User fact number ${i}` }),
            );
            const { extractor } = createExtractor([json(many)], { maxMemories: 10 });

            const result = await extractor.extract({
                messages: [msg("u1", "user", "lots of facts")],
            });

            expect(result).toHaveLength(10);
        });
    });

    describe("secret filter", () => {
        it.each([
            ["an API key pattern", "User's key is sk-abcdef1234567890abcdef"],
            ["the word password", "User's password is hunter2"],
            ["a long random token", "User token is " + "A1b2C3d4".repeat(6)],
        ])("drops memories containing %s", async (_label, content) => {
            const { extractor } = createExtractor([json([memory({ content })])]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "here is my secret")],
            });

            expect(result).toEqual([]);
        });
    });

    describe("episodic memories", () => {
        it("keeps occurredAt for episodic memories", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({
                        kind: "episodic",
                        category: "fact",
                        content: "User switched from Prisma to Drizzle",
                        occurredAt: "2026-11-15",
                    }),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I moved to Drizzle last week")],
            });

            expect(result[0]!.occurredAt).toBe("2026-11-15");
        });

        it("nulls occurredAt for semantic memories", async () => {
            const { extractor } = createExtractor([
                json([memory({ kind: "semantic", occurredAt: "2026-11-15" })]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I use TypeScript")],
            });

            expect(result[0]!.occurredAt).toBeNull();
        });

        it("drops candidates with a malformed occurredAt", async () => {
            const { extractor } = createExtractor([
                json([
                    memory({
                        kind: "episodic",
                        occurredAt: "last week",
                        content: "User did something",
                    }),
                ]),
            ]);

            const result = await extractor.extract({
                messages: [msg("u1", "user", "I did something last week")],
            });

            expect(result).toEqual([]);
        });
    });
});