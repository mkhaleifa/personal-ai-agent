import { readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { createHash } from "node:crypto";
import { extractText, getDocumentProxy } from "unpdf";

import type { DocumentSourceType } from "@personal-agent/core";

export interface LoadedDocument {
    filename: string;
    sourceType: DocumentSourceType;
    mimeType: string;
    contentHash: string;
    text: string;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 200;

function cleanText(text: string): string {
    return text
        .replace(/\u0000/g, "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export async function loadDocumentFile(
    filePath: string,
): Promise<LoadedDocument> {
    const fileStats = await stat(filePath);
    if (!fileStats.isFile()) {
        throw new Error("The supplied path is not a file");
    }
    if (fileStats.size === 0) {
        throw new Error("The document is empty");
    }
    if (fileStats.size > MAX_FILE_SIZE) {
        throw new Error("Document exceeds the 20 MB size limit");
    }
    const extension = extname(filePath).toLowerCase();
    const filename = basename(filePath);
    const buffer = await readFile(filePath);

    const contentHash = createHash("sha256")
        .update(buffer)
        .digest("hex");

    let sourceType: DocumentSourceType;
    let mimeType: string;
    let extractedText: string;

    if (extension === ".pdf") {
        sourceType = "pdf";
        mimeType = "application/pdf";

        const pdf = await getDocumentProxy(
            new Uint8Array(buffer),
        );

        if (pdf.numPages > MAX_PDF_PAGES) {
            throw new Error(
                `PDF has ${pdf.numPages} pages. Maximum allowed is ${MAX_PDF_PAGES}`,
            );
        }

        const result = await extractText(pdf, {
            mergePages: true,
        });

        extractedText = Array.isArray(result.text)
            ? result.text.join("\n\n")
            : result.text;
    } else if (extension === ".txt") {
        sourceType = "txt";
        mimeType = "text/plain";
        extractedText = buffer.toString("utf8");
    } else if (
        extension === ".md" ||
        extension === ".markdown"
    ) {
        sourceType = "markdown";
        mimeType = "text/markdown";
        extractedText = buffer.toString("utf8");
    } else {
        throw new Error(
            "Unsupported file type. Use PDF, TXT, MD, or MARKDOWN.",
        );
    }
    const text = cleanText(extractedText);

    if (text.length === 0) {
        throw new Error(
            "No readable text found in this document. Scanned PDFs need OCR.",
        );
    }
    return {
        filename,
        sourceType,
        mimeType,
        contentHash,
        text,
    };
}
