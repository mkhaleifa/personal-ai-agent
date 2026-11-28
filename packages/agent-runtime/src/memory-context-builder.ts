import type { SimilarMemory } from "@personal-agent/core";

export interface MemoryContext {
    text: string;
    memories: Array<{
        id: string;
        category: string;
        similarity: number;
    }>;
}

export function buildMemoryContext(
    results: SimilarMemory[],
    maxCharacters = 6000,
): MemoryContext {
    if (!Number.isInteger(maxCharacters) || maxCharacters < 1) {
        throw new Error("maxCharacters must be a positive integer");
    }

    const sections: string[] = [];
    const memories: MemoryContext["memories"] = [];
    let usedCharacters = 0;

    for (const [index, result] of results.entries()) {
        const section = [
            `[Memory ${index + 1}]`,
            `Category: ${result.memory.category}`,
            `Similarity: ${result.similarity.toFixed(3)}`,
            `Content: ${result.memory.content}`,
        ].join("\n");

        const separator = sections.length > 0 ? "\n\n" : "";
        const remaining = maxCharacters - usedCharacters - separator.length;

        if (remaining <= 0) break;

        const content = section.slice(0, remaining);

        sections.push(content);
        usedCharacters += separator.length + content.length;

        memories.push({
            id: result.memory.id,
            category: result.memory.category,
            similarity: result.similarity,
        });

        if (content.length < section.length) break;
    }

    return {
        text: sections.join("\n\n"),
        memories,
    };
}