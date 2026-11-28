
import type {
    SimilarDocumentChunk,
} from "@personal-agent/core";

export interface RAGContext {
    text: string;
    sources: Array<{
        filename: string;
        chunkId: string;
        similarity: number;
    }>;
}

export interface RAGContextOptions {
    maxCharacters?: number;
}

export function buildRAGContext(
    results: SimilarDocumentChunk[],
    options: RAGContextOptions = {},
): RAGContext {
    const maxCharacters = options.maxCharacters ?? 12_000;

    if (!Number.isInteger(maxCharacters) || maxCharacters < 1) {
        throw new Error("maxCharacters must be a positive integer");
    }

    const sources: RAGContext["sources"] = [];
    const sections: string[] = [];

    let usedCharacters = 0;
    for (const [index, result] of results.entries()) {
        const section =
            `[Source ${index + 1}]\n` +
            `Document: ${result.filename}\n` +
            `Similarity: ${result.similarity.toFixed(3)}\n` +
            `Content:\n${result.chunk.content}`;

        const remaining = maxCharacters - usedCharacters;

        if (remaining <= 0) {
            break;
        }

        const finalSection = section.slice(0, remaining);
        sections.push(finalSection);
        usedCharacters += finalSection.length;
        sources.push({
            filename: result.filename,
            chunkId: result.chunk.id,
            similarity: result.similarity,
        });

        if (finalSection.length < section.length) {
            break;
        }
    }

    return {
        text: sections.length > 0
            ? sections.join("\n\n---\n\n")
            : "No relevant documents were found.",
        sources,
    };
}
