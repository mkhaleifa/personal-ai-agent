import { describe, expect, it, vi } from "vitest";

import type {
    LLMMessage,
    LLMProvider,
    MemoryRetriever,
    DocumentRetriever,
    SimilarMemory,
    SimilarDocumentChunk,
} from "@personal-agent/core";

import {
    createAgentGraph,
    createDefaultToolRegistry,
    DEFAULT_TOOL_POLICY,
} from "../src/index.js";

const userId = "11111111-1111-4111-8111-111111111111";
const conversationId = "22222222-2222-4222-8222-222222222222";
const runId = "33333333-3333-4333-8333-333333333333";

describe("Agent retrieval integration", () => {
    it("combines two memories and document context before generating an answer", async () => {
        const memoryResults: SimilarMemory[] = [
            {
                memory: {
                    id: "memory-1",
                    userId,
                    kind: "semantic",
                    category: "profile",
                    content: "User's name is Mohamed",
                    normalizedContent: "user's name is mohamed",
                    confidence: 1,
                    importance: 0.9,
                    occurredAt: null,
                    sourceMessageId: null,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
                similarity: 0.95,
            },
            {
                memory: {
                    id: "memory-2",
                    userId,
                    kind: "semantic",
                    category: "skill",
                    content: "User is learning fullstack development",
                    normalizedContent: "user is learning fullstack development",
                    confidence: 1,
                    importance: 0.9,
                    occurredAt: null,
                    sourceMessageId: null,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
                similarity: 0.91,
            },
        ];

        const documentResults: SimilarDocumentChunk[] = [
            {
                chunk: {
                    id: "chunk-1",
                    documentId: "document-1",
                    userId,
                    chunkIndex: 0,
                    content: "The project uses PostgreSQL as its database.",
                    characterCount: 47,
                    createdAt: new Date(),
                },
                filename: "architecture.md",
                similarity: 0.92,
            },
        ];

        const memoryRetriever: MemoryRetriever = {
            retrieve: vi.fn().mockResolvedValue(memoryResults),
        };

        const documentRetriever: DocumentRetriever = {
            retrieve: vi.fn().mockResolvedValue(documentResults),
        };

        let receivedMessages: readonly LLMMessage[] = [];

        const provider = {
            name: "fake-provider",

            generate: vi.fn(async (messages: readonly LLMMessage[]) => {
                receivedMessages = messages;

                return {
                    id: "fake-response",
                    provider: "fake-provider",
                    model: "fake-model",
                    content:
                        "Your name is Mohamed, you are learning fullstack development, and your project uses PostgreSQL.",
                    finishReason: "stop",
                    usage: null,
                    toolCalls: [],
                };
            }),
        } as unknown as LLMProvider;

        const messages = {
            listByConversationId: vi.fn().mockResolvedValue([
                {
                    id: "message-1",
                    conversationId,
                    role: "user",
                    content:
                        "What is my name, what am I learning, and which database does my project use?",
                },
            ]),

            create: vi.fn().mockResolvedValue({
                id: "assistant-message-1",
            }),
        };

        const agentRuns = {
            markRunning: vi.fn().mockResolvedValue({ id: runId }),
            complete: vi.fn().mockResolvedValue({ id: runId }),
        };

        const graph = createAgentGraph({
            provider,
            messages: messages as never,
            agentRuns: agentRuns as never,
            toolRegistry: createDefaultToolRegistry(),
            toolPolicy: DEFAULT_TOOL_POLICY,
            memoryRetriever,
            documentRetriever,
        });

        const result = await graph.invoke({
            userId,
            conversationId,
            runId,
        });

        expect(memoryRetriever.retrieve).toHaveBeenCalledWith(
            userId,
            expect.stringContaining("What is my name"),
            expect.any(Object),
        );

        expect(documentRetriever.retrieve).toHaveBeenCalledWith(
            userId,
            expect.stringContaining("What is my name"),
            expect.any(Object),
        );

        const systemMessage = receivedMessages.find(
            (message) => message.role === "system",
        );

        expect(systemMessage?.content).toContain("<personal_memories>");
        expect(systemMessage?.content).toContain("Mohamed");
        expect(systemMessage?.content).toContain(
            "learning fullstack development",
        );

        expect(systemMessage?.content).toContain("<retrieved_context>");
        expect(systemMessage?.content).toContain("PostgreSQL");

        expect(result.assistantResponse).toContain("Mohamed");
        expect(messages.create).toHaveBeenCalled();
        expect(agentRuns.complete).toHaveBeenCalled();
    });

    it("continues when one retriever fails", async () => {
        const memoryRetriever: MemoryRetriever = {
            retrieve: vi.fn().mockRejectedValue(
                new Error("Memory database unavailable"),
            ),
        };

        const documentRetriever: DocumentRetriever = {
            retrieve: vi.fn().mockResolvedValue([]),
        };

        const provider = {
            name: "fake-provider",
            generate: vi.fn().mockResolvedValue({
                id: "fake-response",
                provider: "fake-provider",
                model: "fake-model",
                content: "I can still answer your question.",
                finishReason: "stop",
                usage: null,
                toolCalls: [],
            }),
        } as unknown as LLMProvider;

        const messages = {
            listByConversationId: vi.fn().mockResolvedValue([
                {
                    id: "message-1",
                    conversationId,
                    role: "user",
                    content: "Hello",
                },
            ]),
            create: vi.fn().mockResolvedValue({ id: "assistant-message-1" }),
        };

        const agentRuns = {
            markRunning: vi.fn().mockResolvedValue({ id: runId }),
            complete: vi.fn().mockResolvedValue({ id: runId }),
        };

        const graph = createAgentGraph({
            provider,
            messages: messages as never,
            agentRuns: agentRuns as never,
            toolRegistry: createDefaultToolRegistry(),
            toolPolicy: DEFAULT_TOOL_POLICY,
            memoryRetriever,
            documentRetriever,
        });

        const result = await graph.invoke({
            userId,
            conversationId,
            runId,
        });

        expect(provider.generate).toHaveBeenCalled();
        expect(result.assistantResponse).toBe(
            "I can still answer your question.",
        );
    });
});

// USERR_ID=e7c51444-7a1f-4728-8a08-4fd827fb5a16

