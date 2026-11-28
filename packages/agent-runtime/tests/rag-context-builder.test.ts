import { describe, expect, it } from "vitest";
import { buildRAGContext } from "../src/rag-context-builder.js";
import type { SimilarDocumentChunk } from "@personal-agent/core";

const results: SimilarDocumentChunk[] = [
    {
        chunk: {
            id: "chunk-1",
            documentId: "document-1",
            userId: "user-1",
            chunkIndex: 0,
            content: "RAG retrieves relevant information from documents.",
            characterCount: 51,
            createdAt: new Date(),
        },
        filename: "rag-notes.md",
        similarity: 0.91,
    },
    {
        chunk: {
            id: "chunk-2",
            documentId: "document-1",
            userId: "user-1",
            chunkIndex: 1,
            content: "Embeddings represent text as numerical vectors.",
            characterCount: 49,
            createdAt: new Date(),
        },
        filename: "rag-notes.md",
        similarity: 0.84,
    },
];

describe("buildRAGContext", () => {
    it("formats retrieved chunks with source information", () => {
        const result = buildRAGContext(results);
        expect(result.text).toContain("[Source 1]");
        expect(result.text).toContain("rag-notes.md");
        expect(result.text).toContain("RAG retrieves relevant information");
        expect(result.sources).toHaveLength(2);
    });

    it("returns an empty-context message when no results exist", () => {
        const result = buildRAGContext([]);

        expect(result.text).toBe(
            "No relevant documents were found.",
        );
        expect(result.sources).toHaveLength(0);
    });

    it("respects the maximum character limit", () => {
        const result = buildRAGContext(results, {
            maxCharacters: 50,
        });

        expect(result.text.length).toBeLessThanOrEqual(50);
    });

    it("rejects an invalid character limit", () => {
        expect(() =>
            buildRAGContext(results, {
                maxCharacters: 0,
            }),
        ).toThrow();
    });
});
