
"use client";

import { useMemo, useState } from "react";

import {
    useDeleteDocument,
    useDocuments,
} from "@/hooks/use-documents";

import type { DocumentStatus } from "@/types/document";

import { DocumentUpload } from "./document-upload";
import { DocumentCard } from "./document-card";
import { DocumentDetails } from "./document-details";

type StatusFilter = DocumentStatus | "all";

export function KnowledgeDashboard() {
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState<StatusFilter>("all");
    const [selectedDocumentId, setSelectedDocumentId] =
        useState<string | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const {
        data: documents = [],
        isPending,
        isError,
        error,
        refetch,
    } = useDocuments();

    const deleteMutation = useDeleteDocument();

    const filteredDocuments = useMemo(() => {
        const query = search.trim().toLowerCase();

        return documents.filter((document) => {
            const matchesSearch =
                !query ||
                document.filename.toLowerCase().includes(query);

            const matchesStatus =
                status === "all" || document.status === status;

            return matchesSearch && matchesStatus;
        });
    }, [documents, search, status]);

    const readyCount = documents.filter(
        (document) => document.status === "ready",
    ).length;

    const processingCount = documents.filter(
        (document) => document.status === "processing",
    ).length;

    const failedCount = documents.filter(
        (document) => document.status === "failed",
    ).length;

    async function handleDelete(documentId: string) {
        try {
            await deleteMutation.mutateAsync(documentId);

            setDeleteId(null);
            setSelectedDocumentId((current) =>
                current === documentId ? null : current,
            );

            setNotice("Document and its associated data were deleted.");
        } catch {
            setNotice("Could not delete this document. Please try again.");
        }
    }

    return (
        <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <header>
                <p className="text-sm font-medium text-stone-500">
                    Personal AI Agent
                </p>

                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
                    Knowledge Base
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
                    Upload and manage the documents your agent can search
                    when answering questions.
                </p>
            </header>

            <section className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <p className="text-xs text-stone-500">
                        Total documents
                    </p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
                        {documents.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <p className="text-xs text-stone-500">
                        Ready for retrieval
                    </p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
                        {readyCount}
                    </p>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                    <p className="text-xs text-stone-500">
                        Processing / failed
                    </p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums text-stone-900">
                        {processingCount + failedCount}
                    </p>
                    <p className="mt-1 text-xs text-stone-400">
                        {processingCount} processing · {failedCount} failed
                    </p>
                </div>
            </section>

            <DocumentUpload />

            {notice && (
                <div
                    role="status"
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700"
                >
                    <span>{notice}</span>

                    <button
                        type="button"
                        onClick={() => setNotice(null)}
                        className="text-xs text-stone-500 hover:text-stone-900"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {deleteMutation.isError && (
                <p role="alert" className="text-sm text-red-700">
                    {deleteMutation.error.message}
                </p>
            )}

            <section className="space-y-4">
                <div>
                    <h2 className="text-lg font-semibold text-stone-900">
                        Your documents
                    </h2>
                    <p className="mt-1 text-sm text-stone-500">
                        Manage uploaded files and inspect their extracted content.
                    </p>
                </div>

                <div className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                    <div>
                        <label
                            htmlFor="document-search"
                            className="mb-2 block text-xs font-medium text-stone-600"
                        >
                            Search documents
                        </label>

                        <input
                            id="document-search"
                            type="search"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search filenames..."
                            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm outline-none focus:border-stone-500"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="document-status"
                            className="mb-2 block text-xs font-medium text-stone-600"
                        >
                            Processing status
                        </label>

                        <select
                            id="document-status"
                            value={status}
                            onChange={(event) =>
                                setStatus(
                                    event.target.value as StatusFilter,
                                )
                            }
                            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-500"
                        >
                            <option value="all">All statuses</option>
                            <option value="processing">Processing</option>
                            <option value="ready">Ready</option>
                            <option value="failed">Failed</option>
                        </select>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-stone-500">
                        {filteredDocuments.length}{" "}
                        {filteredDocuments.length === 1
                            ? "document"
                            : "documents"}{" "}
                        found
                    </p>

                    <button
                        type="button"
                        onClick={() => refetch()}
                        className="rounded-lg px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
                    >
                        Refresh
                    </button>
                </div>

                {isPending && (
                    <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
                        Loading documents...
                    </div>
                )}

                {isError && (
                    <div className="rounded-2xl border border-red-200 bg-white p-6">
                        <p className="text-sm text-red-700">
                            {error instanceof Error
                                ? error.message
                                : "Could not load documents."}
                        </p>

                        <button
                            type="button"
                            onClick={() => refetch()}
                            className="mt-3 text-sm font-medium text-stone-800 underline"
                        >
                            Try again
                        </button>
                    </div>
                )}

                {!isPending &&
                    !isError &&
                    filteredDocuments.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
                            <h3 className="font-medium text-stone-900">
                                {documents.length === 0
                                    ? "No documents uploaded"
                                    : "No matching documents"}
                            </h3>

                            <p className="mt-2 text-sm text-stone-500">
                                {documents.length === 0
                                    ? "Upload a document above to start building your knowledge base."
                                    : "Try a different filename or status filter."}
                            </p>
                        </div>
                    )}

                {!isPending &&
                    !isError &&
                    filteredDocuments.length > 0 && (
                        <div className="grid gap-4 lg:grid-cols-2">
                            {filteredDocuments.map((document) => (
                                <DocumentCard
                                    key={document.id}
                                    document={document}
                                    deleting={
                                        deleteMutation.isPending &&
                                        deleteMutation.variables === document.id
                                    }
                                    confirmingDelete={deleteId === document.id}
                                    onView={() =>
                                        setSelectedDocumentId(document.id)
                                    }
                                    onDelete={() => setDeleteId(document.id)}
                                    onConfirmDelete={() =>
                                        void handleDelete(document.id)
                                    }
                                    onCancelDelete={() => setDeleteId(null)}
                                />
                            ))}
                        </div>
                    )}
            </section>

            {selectedDocumentId && (
                <DocumentDetails
                    documentId={selectedDocumentId}
                    onClose={() => setSelectedDocumentId(null)}
                />
            )}
        </main>
    );
}
