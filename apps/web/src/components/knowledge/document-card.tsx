
import type { DocumentSummary } from "@/types/document";
import { DocumentStatusBadge } from "./document-status";

interface DocumentCardProps {
    document: DocumentSummary;
    deleting: boolean;
    confirmingDelete: boolean;
    onView: () => void;
    onDelete: () => void;
    onConfirmDelete: () => void;
    onCancelDelete: () => void;
}

function formatDate(value: string): string {
    return new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export function DocumentCard({
                                 document,
                                 deleting,
                                 confirmingDelete,
                                 onView,
                                 onDelete,
                                 onConfirmDelete,
                                 onCancelDelete,
                             }: DocumentCardProps) {
    return (
        <article className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3
                        className="truncate font-semibold text-stone-900"
                        title={document.filename}
                    >
                        {document.filename}
                    </h3>

                    <p className="mt-1 text-xs uppercase text-stone-400">
                        {document.sourceType}
                    </p>
                </div>

                <DocumentStatusBadge status={document.status} />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-stone-50 p-3">
                    <p className="text-xs text-stone-500">
                        Text chunks
                    </p>

                    <p className="mt-1 text-xl font-semibold tabular-nums text-stone-900">
                        {document.chunkCount}
                    </p>
                </div>

                <div className="rounded-xl bg-stone-50 p-3">
                    <p className="text-xs text-stone-500">
                        Uploaded
                    </p>

                    <p className="mt-2 text-sm font-medium text-stone-800">
                        {formatDate(document.createdAt)}
                    </p>
                </div>
            </div>

            {document.status === "failed" && document.error && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                    {document.error}
                </p>
            )}

            {document.status === "processing" && (
                <p className="mt-4 text-xs text-stone-500">
                    Extracting content and generating embeddings...
                </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                <button
                    type="button"
                    onClick={onView}
                    className="text-sm font-medium text-stone-800 hover:underline"
                >
                    View details
                </button>

                {confirmingDelete ? (
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={deleting}
                            onClick={onCancelDelete}
                            className="rounded-lg px-3 py-2 text-xs text-stone-600 hover:bg-stone-100"
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            disabled={deleting}
                            onClick={onConfirmDelete}
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                        >
                            {deleting ? "Deleting..." : "Confirm delete"}
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={onDelete}
                        className="rounded-lg px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                        Delete
                    </button>
                )}
            </div>
        </article>
    );
}
