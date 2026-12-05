
"use client";

import { useDocument } from "@/hooks/use-documents";

interface DocumentDetailsProps {
    documentId: string;
    onClose: () => void;
}

export function DocumentDetails({documentId, onClose,}: DocumentDetailsProps) {
    const {
        data: document,
        isPending,
        isError,
        error,
        refetch,
    } = useDocument(documentId);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="document-details-title"
                className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            >
                <div className="mb-5 flex items-start justify-between gap-4">
                    <div>
                        <h2
                            id="document-details-title"
                            className="text-lg font-semibold text-stone-900"
                        >
                            Document details
                        </h2>

                        <p className="mt-1 text-sm text-stone-500">
                            Inspect document metadata and extracted chunks.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-100"
                    >
                        Close
                    </button>
                </div>

                {isPending && (
                    <p className="py-10 text-center text-sm text-stone-500">
                        Loading document details...
                    </p>
                )}

                {isError && (
                    <div className="rounded-xl bg-red-50 p-4">
                        <p className="text-sm text-red-700">
                            {error instanceof Error
                                ? error.message
                                : "Could not load document details."}
                        </p>

                        <button
                            type="button"
                            onClick={() => refetch()}
                            className="mt-3 text-sm font-medium text-red-800 underline"
                        >
                            Try again
                        </button>
                    </div>
                )}

                {document && (
                    <div className="space-y-5">
                        <div className="rounded-xl bg-stone-50 p-4">
                            <h3 className="break-all font-medium text-stone-900">
                                {document.filename}
                            </h3>

                            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-xs text-stone-500">
                                        Source type
                                    </dt>
                                    <dd className="mt-1 capitalize text-stone-800">
                                        {document.sourceType}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-stone-500">
                                        MIME type
                                    </dt>
                                    <dd className="mt-1 text-stone-800">
                                        {document.mimeType ?? "Not available"}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-stone-500">
                                        Processing status
                                    </dt>
                                    <dd className="mt-1 capitalize text-stone-800">
                                        {document.status}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-stone-500">
                                        Chunk count
                                    </dt>
                                    <dd className="mt-1 text-stone-800">
                                        {document.chunkCount}
                                    </dd>
                                </div>
                            </dl>
                        </div>

                        {document.status === "failed" && document.error && (
                            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                                {document.error}
                            </div>
                        )}

                        <div>
                            <div className="mb-3 flex items-center justify-between">
                                <h3 className="font-semibold text-stone-900">
                                    Extracted chunks
                                </h3>

                                <span className="text-xs text-stone-500">
                                    {document.chunks.length} loaded
                                </span>
                            </div>

                            {document.status === "processing" && (
                                <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
                                    Chunks will appear here when processing finishes.
                                </p>
                            )}

                            {document.status === "ready" &&
                                document.chunks.length === 0 && (
                                    <p className="rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
                                        No chunks were returned for this document.
                                    </p>
                                )}

                            <div className="space-y-3">
                                {document.chunks.map((chunk) => (
                                    <article
                                        key={chunk.id}
                                        className="rounded-xl border border-stone-200 p-4"
                                    >
                                        <div className="mb-2 flex items-center justify-between gap-3">
                                            <span className="text-xs font-medium text-stone-700">
                                                Chunk {chunk.chunkIndex + 1}
                                            </span>

                                            <span className="text-xs text-stone-400">
                                                {chunk.characterCount} characters
                                            </span>
                                        </div>

                                        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-stone-700">
                                            {chunk.content}
                                        </p>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
