
import { apiRequest, ApiError } from "@/lib/api-client";

import type {
    DocumentSummary,
    DocumentDetails,
    UploadDocumentResult,
} from "@/types/document";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function getUserId(): string {
    const userId = process.env.NEXT_PUBLIC_DEV_USER_ID;

    if (!userId) {
        throw new Error("NEXT_PUBLIC_DEV_USER_ID is not configured");
    }

    return userId;
}

interface ApiResponse<T> {
    data: T;
}

async function uploadDocument(
    file: File,
): Promise<UploadDocumentResult> {
    if (file.size === 0) {
        throw new Error("The selected file is empty");
    }

    if (file.size > 20 * 1024 * 1024) {
        throw new Error("Maximum document size is 20 MB");
    }

    const allowedExtensions = [".pdf", ".txt", ".md", ".markdown"];
    const extension = file.name
        .slice(file.name.lastIndexOf("."))
        .toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        throw new Error(
            "Unsupported file type. Upload PDF, TXT, or Markdown",
        );
    }

    const formData = new FormData();
    formData.append("file", file, file.name);

    const response = await fetch(
        `${API_URL}/api/documents`,
        {
            method: "POST",
            headers: {
                Accept: "application/json",
                "x-user-id": getUserId(),
            },
            body: formData,
        },
    );

    let result: ApiResponse<UploadDocumentResult> | {
        message?: string;
        error?: string;
    };

    try {
        result = await response.json();
    } catch {
        throw new ApiError(
            "The server returned an invalid response",
            response.status,
        );
    }

    if (!response.ok) {
        const message =
            "message" in result && result.message
                ? result.message
                : "Document upload failed";

        throw new ApiError(message, response.status);
    }

    if (!("data" in result) || !result.data?.document) {
        throw new ApiError(
            "The server returned an unexpected upload response",
            response.status,
        );
    }

    return result.data;
}

export async function getDocuments(): Promise<DocumentSummary[]> {
    const response = await apiRequest<ApiResponse<DocumentSummary[]>>(
        "/api/documents",
    );

    return response.data;
}

export async function getDocument(
    documentId: string,
): Promise<DocumentDetails> {
    const response = await apiRequest<ApiResponse<DocumentDetails>>(
        `/api/documents/${encodeURIComponent(documentId)}`,
    );

    return response.data;
}

export async function deleteDocument(
    documentId: string,
): Promise<void> {
    await apiRequest<void>(
        `/api/documents/${encodeURIComponent(documentId)}`,
        {
            method: "DELETE",
        },
    );
}

export { uploadDocument };
