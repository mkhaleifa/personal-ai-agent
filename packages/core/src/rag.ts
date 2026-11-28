
import type { SimilarDocumentChunk } from "./document.js";

export interface DocumentRetriever {
    retrieve(
        userId: string,
        query: string,
        options?: {
            limit?: number;
            minSimilarity?: number;
        },
    ): Promise<SimilarDocumentChunk[]>;
}
