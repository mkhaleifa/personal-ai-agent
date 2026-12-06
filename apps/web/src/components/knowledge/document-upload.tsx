"use client";
import { useRef, useState } from "react";
import { useUploadDocument } from "@/hooks/use-documents";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = [
    "application/pdf",
    "text/plain",
    "text/markdown",
];

const ACCEPTED_EXTENSIONS = [".pdf", ".txt", ".md", ".markdown"];
function isSupportedFile(file: File): boolean {
    const extension = file.name.toLowerCase().slice(
        file.name.lastIndexOf("."),
    );
    return (
        ACCEPTED_TYPES.includes(file.type) ||
        ACCEPTED_EXTENSIONS.includes(extension)
    );
}

interface DocumentUploadProps {
    onUploaded?: () => void;
}

export function DocumentUpload({onUploaded,}: DocumentUploadProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const uploadMutation = useUploadDocument();
    async function handleFile(file?: File) {
        if (!file) return;

        setError(null);

        if (!isSupportedFile(file)) {
            setError("Choose a PDF, TXT, or Markdown file.");
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            setError("The maximum file size is 10 MB.");
            return;
        }

        try {
            await uploadMutation.mutateAsync(file);
            if (inputRef.current) inputRef.current.value = "";
            onUploaded?.();
        } catch (uploadError) {
            setError(
                uploadError instanceof Error
                    ? uploadError.message
                    : "Could not upload this document.",
            );
        }
    }

    return (
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="mb-4">
                <h2 className="font-semibold text-stone-900">
                    Upload documents
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                    Add documents to your agent&apos;s searchable knowledge base.
                </p>
            </div>

            <button
                type="button"
                disabled={uploadMutation.isPending}
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    void handleFile(event.dataTransfer.files[0]);
                }}
                className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-10 text-center transition ${
                    dragging
                        ? "border-stone-700 bg-stone-50"
                        : "border-stone-300 hover:border-stone-500 hover:bg-stone-50"
                } disabled:cursor-not-allowed disabled:opacity-50`}
            >
                <span className="mb-3 text-3xl" aria-hidden="true">
                    ↑
                </span>

                <span className="text-sm font-medium text-stone-800">
                    {uploadMutation.isPending
                        ? "Uploading document..."
                        : "Click to select or drag a file here"}
                </span>

                <span className="mt-2 text-xs text-stone-500">
                    PDF, TXT, Markdown · Maximum 10 MB
                </span>
            </button>

            <input
                ref={inputRef}
                type="file"
                accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
                className="hidden"
                onChange={(event) =>
                    void handleFile(event.target.files?.[0])
                }
            />

            {uploadMutation.isPending && (
                <p className="mt-3 text-sm text-stone-500" role="status">
                    Sending file to the document ingestion service...
                </p>
            )}

            {error && (
                <p
                    role="alert"
                    className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                    {error}
                </p>
            )}

            {uploadMutation.isSuccess && (
                <p
                    role="status"
                    className="mt-3 text-sm text-green-700"
                >
                    Upload request completed. Document processing status will update below.
                </p>
            )}
        </section>
    );
}
