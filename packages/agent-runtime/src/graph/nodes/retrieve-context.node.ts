import { buildMemoryContext } from "../../memory-context-builder.js";
import { buildRAGContext } from "../../rag-context-builder.js";
import { latestUserMessage, type AgentNode, type GraphContext } from "../context.js";
import { buildRagSystemBlock } from "../system-prompt.js";
import { isPersonalMemoryQuestion } from "../question-routing.js";

const MEMORY_LIMIT = 5;
const RAG_LIMIT = 5;

export function createRetrieveContextNode(ctx: GraphContext): AgentNode {
    return async (state) => ctx.observe(state.runId, "context.retrieve", async () => {
        const query = latestUserMessage(state.messages).trim();
        if (!query) return {};
        const personal = isPersonalMemoryQuestion(query);
        const memoryQuery = personal
            ? "the user's latest stated name, personal goals, active projects, preferences, plans, and background"
            : query;

        const [memoryResult, documentResult] = await Promise.allSettled([
            ctx.memoryRetriever
                ? ctx.observe(state.runId, "memory.retrieve", () => ctx.memoryRetriever!.retrieve(state.userId, memoryQuery, {
                    limit: personal ? 20 : MEMORY_LIMIT,
                    minSimilarity: personal ? 0 : ctx.memoryMinSimilarity,
                }))
                : Promise.resolve([]),
            ctx.documentRetriever
                ? ctx.observe(state.runId, "document.retrieve", () => ctx.documentRetriever!.retrieve(state.userId, query, {
                    limit: RAG_LIMIT,
                    minSimilarity: ctx.documentMinSimilarity,
                }))
                : Promise.resolve([]),
        ]);

        ctx.throwIfCancelled();
        const memories = memoryResult.status === "fulfilled" ? memoryResult.value : [];
        const documents = documentResult.status === "fulfilled" ? documentResult.value : [];
        if (memoryResult.status === "rejected") ctx.logger?.warn("Memory retrieval failed", { runId: state.runId, error: String(memoryResult.reason) });
        if (documentResult.status === "rejected") ctx.logger?.warn("Document retrieval failed", { runId: state.runId, error: String(documentResult.reason) });

        ctx.emit({ type: "context_retrieved", memories: memories.length, documents: documents.length });
        const memoryText = memories.length ? buildMemoryContext(memories).text : "";
        const documentText = documents.length ? buildRAGContext(documents).text : "";
        if (!memoryText && !documentText) return {};

        const blocks = [
            memoryText ? [
                "Relevant personal memories (older entries may be superseded by newer user statements):",
                "For personal facts, prefer the latest explicit user statement in the conversation. If memory entries conflict and the conversation does not resolve them, ask the user.",
                "<personal_memories>", memoryText, "</personal_memories>",
            ].join("\n") : "",
            documentText ? buildRagSystemBlock(documentText) : "",
        ].filter(Boolean).join("\n\n");

        return { messages: state.messages.map((message, index) => index === 0 && message.role === "system"
                ? { ...message, content: `${message.content}\n\n${blocks}` }
                : message) };
    });
}
