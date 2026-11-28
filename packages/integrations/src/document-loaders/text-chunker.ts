export interface ChunkOptions {
    chunkSize?: number;
    chunkOverlap?: number;
}

export interface TextChunk {
    index: number;
    content: string;
    characterCount: number;
}

export function splitText(
    input: string,
    options: ChunkOptions = {},
): TextChunk[] {
    const chunkSize = options.chunkSize ?? 1200;
    const chunkOverlap = options.chunkOverlap ?? 200;

    if (!Number.isInteger(chunkSize) || chunkSize < 100) {
        throw new Error("chunkSize must be an integer >= 100");
    }

    if (
        !Number.isInteger(chunkOverlap) ||
        chunkOverlap < 0 ||
        chunkOverlap >= chunkSize
    ) {
        throw new Error(
            "chunkOverlap must be >= 0 and smaller than chunkSize",
        );
    }

    const text = input.trim();
    if (!text) {
        return [];
    }

    const chunks: TextChunk[] = [];
    let start = 0;
    while (start < text.length) {
        let end = Math.min(start + chunkSize, text.length);

        if (end < text.length) {
            const searchArea = text.slice(start, end);

            const paragraphBoundary = searchArea.lastIndexOf("\n\n");
            const sentenceBoundary = searchArea.lastIndexOf(". ");
            const wordBoundary = searchArea.lastIndexOf(" ");

            const boundary = Math.max(
                paragraphBoundary,
                sentenceBoundary,
                wordBoundary,
            );
            if (boundary > chunkSize * 0.55) {
                end = start + boundary + 1;
            }
        }

        const content = text.slice(start, end).trim();
        if (content.length > 0) {
            chunks.push({
                index: chunks.length,
                content,
                characterCount: content.length,
            });
        }

        if (end >= text.length) {
            break;
        }
        start = Math.max(
            start + 1,
            end - chunkOverlap,
        );
    }

    return chunks;
}
