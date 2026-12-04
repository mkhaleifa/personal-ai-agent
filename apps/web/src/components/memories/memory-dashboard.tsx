
"use client";

import { useMemo, useState, type FormEvent } from "react";

import {
    useDeleteMemory,
    useMemories,
    useUpdateMemory,
} from "@/hooks/use-memories";

import type {
    Memory,
    MemoryCategory,
    MemoryKind,
} from "@/types/memory";

const categories: MemoryCategory[] = [
    "profile",
    "preference",
    "skill",
    "goal",
    "project",
    "constraint",
    "fact",
];

function formatDate(value: string): string {
    return new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

function formatPercentage(value: number): string {
    return `${Math.round(value * 100)}%`;
}

interface MemoryEditorProps {
    memory: Memory;
    saving: boolean;
    onClose: () => void;
    onSave: (input: {
        content: string;
        confidence: number;
        importance: number;
    }) => Promise<void>;
}

function MemoryEditor({
                          memory,
                          saving,
                          onClose,
                          onSave,
                      }: MemoryEditorProps) {
    const [content, setContent] = useState(memory.content);
    const [confidence, setConfidence] = useState(
        String(memory.confidence),
    );
    const [importance, setImportance] = useState(
        String(memory.importance),
    );
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);

        const parsedConfidence = Number(confidence);
        const parsedImportance = Number(importance);

        if (!content.trim()) {
            setError("Memory content cannot be empty.");
            return;
        }

        if (
            !Number.isFinite(parsedConfidence) ||
            parsedConfidence < 0 ||
            parsedConfidence > 1
        ) {
            setError("Confidence must be between 0 and 1.");
            return;
        }

        if (
            !Number.isFinite(parsedImportance) ||
            parsedImportance < 0 ||
            parsedImportance > 1
        ) {
            setError("Importance must be between 0 and 1.");
            return;
        }

        try {
            await onSave({
                content: content.trim(),
                confidence: parsedConfidence,
                importance: parsedImportance,
            });
        } catch (saveError) {
            setError(
                saveError instanceof Error
                    ? saveError.message
                    : "Could not update this memory.",
            );
        }
    }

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
                aria-labelledby="memory-editor-title"
                className="w-full max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-xl"
            >
                <div className="mb-5 flex items-start justify-between gap-4">
                    <div>
                        <h2
                            id="memory-editor-title"
                            className="text-lg font-semibold text-stone-900"
                        >
                            Edit memory
                        </h2>
                        <p className="mt-1 text-sm text-stone-500">
                            Update the information your agent remembers.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg px-3 py-1 text-sm text-stone-500 hover:bg-stone-100"
                    >
                        Close
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="memory-content"
                            className="mb-2 block text-sm font-medium text-stone-700"
                        >
                            Memory content
                        </label>

                        <textarea
                            id="memory-content"
                            value={content}
                            onChange={(event) =>
                                setContent(event.target.value)
                            }
                            rows={5}
                            maxLength={5000}
                            className="w-full resize-y rounded-xl border border-stone-300 p-3 text-sm text-stone-900 outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200"
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="memory-confidence"
                                className="mb-2 block text-sm font-medium text-stone-700"
                            >
                                Confidence (0–1)
                            </label>

                            <input
                                id="memory-confidence"
                                type="number"
                                min="0"
                                max="1"
                                step="0.05"
                                value={confidence}
                                onChange={(event) =>
                                    setConfidence(event.target.value)
                                }
                                className="w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-stone-500"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="memory-importance"
                                className="mb-2 block text-sm font-medium text-stone-700"
                            >
                                Importance (0–1)
                            </label>

                            <input
                                id="memory-importance"
                                type="number"
                                min="0"
                                max="1"
                                step="0.05"
                                value={importance}
                                onChange={(event) =>
                                    setImportance(event.target.value)
                                }
                                className="w-full rounded-xl border border-stone-300 p-3 text-sm outline-none focus:border-stone-500"
                            />
                        </div>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                        >
                            {error}
                        </p>
                    )}

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving ? "Saving..." : "Save changes"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}

interface MemoryCardProps {
    memory: Memory;
    deleting: boolean;
    confirmingDelete: boolean;
    onEdit: () => void;
    onDelete: () => void;
    onConfirmDelete: () => void;
    onCancelDelete: () => void;
}

function MemoryCard({
                        memory,
                        deleting,
                        confirmingDelete,
                        onEdit,
                        onDelete,
                        onConfirmDelete,
                        onCancelDelete,
                    }: MemoryCardProps) {
    return (
        <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium capitalize text-stone-700">
                        {memory.category}
                    </span>

                    <span className="rounded-full border border-stone-200 px-3 py-1 text-xs capitalize text-stone-600">
                        {memory.kind}
                    </span>
                </div>

                <span className="text-xs text-stone-400">
                    Updated {formatDate(memory.updatedAt)}
                </span>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-stone-800">
                {memory.content}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                    <div className="mb-1 flex justify-between text-xs text-stone-500">
                        <span>Confidence</span>
                        <span>{formatPercentage(memory.confidence)}</span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div
                            className="h-full rounded-full bg-stone-500"
                            style={{
                                width: `${memory.confidence * 100}%`,
                            }}
                        />
                    </div>
                </div>

                <div>
                    <div className="mb-1 flex justify-between text-xs text-stone-500">
                        <span>Importance</span>
                        <span>{formatPercentage(memory.importance)}</span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div
                            className="h-full rounded-full bg-stone-800"
                            style={{
                                width: `${memory.importance * 100}%`,
                            }}
                        />
                    </div>
                </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                <span className="text-xs text-stone-400">
                    Saved {formatDate(memory.createdAt)}
                </span>

                <div className="flex items-center gap-2">
                    {confirmingDelete ? (
                        <>
                            <span className="text-xs text-red-700">
                                Delete this memory?
                            </span>

                            <button
                                type="button"
                                onClick={onCancelDelete}
                                disabled={deleting}
                                className="rounded-lg px-3 py-2 text-xs text-stone-600 hover:bg-stone-100"
                            >
                                Keep
                            </button>

                            <button
                                type="button"
                                onClick={onConfirmDelete}
                                disabled={deleting}
                                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {deleting ? "Deleting..." : "Confirm"}
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={onEdit}
                                className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
                            >
                                Edit
                            </button>

                            <button
                                type="button"
                                onClick={onDelete}
                                className="rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                                Delete
                            </button>
                        </>
                    )}
                </div>
            </div>
        </article>
    );
}

export function MemoryDashboard() {
    const [search, setSearch] = useState("");
    const [kind, setKind] = useState<MemoryKind | "all">("all");
    const [category, setCategory] = useState<
        MemoryCategory | "all"
    >("all");

    const [editingMemory, setEditingMemory] =
        useState<Memory | null>(null);

    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const filters = useMemo(
        () => ({
            kind: kind === "all" ? undefined : kind,
            category: category === "all" ? undefined : category,
            limit: 500,
        }),
        [kind, category],
    );

    const {
        data: memories = [],
        isPending,
        isError,
        error,
        refetch,
    } = useMemories(filters);

    const updateMutation = useUpdateMemory();
    const deleteMutation = useDeleteMemory();

    const visibleMemories = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        if (!normalizedSearch) return memories;

        return memories.filter((memory) =>
            memory.content.toLowerCase().includes(normalizedSearch),
        );
    }, [memories, search]);

    async function handleSave(input: {
        content: string;
        confidence: number;
        importance: number;
    }) {
        if (!editingMemory) return;

        const result = await updateMutation.mutateAsync({
            id: editingMemory.id,
            input,
        });

        setEditingMemory(null);

        if (result.embeddingSync === "failed") {
            setNotice(
                "Memory updated, but embedding synchronization failed. Retrieval may not reflect the updated content yet.",
            );
        } else if (result.embeddingSync === "not_configured") {
            setNotice(
                "Memory updated, but no embedding service is configured.",
            );
        } else if (result.embeddingSync === "synced") {
            setNotice("Memory updated and its embedding was refreshed.");
        } else {
            setNotice("Memory updated successfully.");
        }
    }

    async function handleDelete(memoryId: string) {
        await deleteMutation.mutateAsync(memoryId);
        setDeleteId(null);
        setNotice("Memory deleted successfully.");
    }

    return (
        <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <header>
                <p className="text-sm font-medium text-stone-500">
                    Personal AI Agent
                </p>

                <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
                            Memory Dashboard
                        </h1>

                        <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
                            Review and manage the information your agent
                            remembers from your conversations.
                        </p>
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
                        <p className="text-xs text-stone-500">
                            Memories loaded
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">
                            {memories.length}
                        </p>
                    </div>
                </div>
            </header>

            {notice && (
                <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700"
                >
                    <span>{notice}</span>

                    <button
                        type="button"
                        onClick={() => setNotice(null)}
                        className="text-xs font-medium text-stone-500 hover:text-stone-900"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {updateMutation.isError && (
                <p role="alert" className="text-sm text-red-700">
                    {updateMutation.error.message}
                </p>
            )}

            {deleteMutation.isError && (
                <p role="alert" className="text-sm text-red-700">
                    {deleteMutation.error.message}
                </p>
            )}

            <section className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_180px_180px]">
                <div>
                    <label
                        htmlFor="memory-search"
                        className="mb-2 block text-xs font-medium text-stone-600"
                    >
                        Search memories
                    </label>

                    <input
                        id="memory-search"
                        type="search"
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                        placeholder="Search by memory content..."
                        className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-100"
                    />
                </div>

                <div>
                    <label
                        htmlFor="memory-kind"
                        className="mb-2 block text-xs font-medium text-stone-600"
                    >
                        Memory kind
                    </label>

                    <select
                        id="memory-kind"
                        value={kind}
                        onChange={(event) =>
                            setKind(event.target.value as MemoryKind | "all")
                        }
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-500"
                    >
                        <option value="all">All kinds</option>
                        <option value="semantic">Semantic</option>
                        <option value="episodic">Episodic</option>
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="memory-category"
                        className="mb-2 block text-xs font-medium text-stone-600"
                    >
                        Category
                    </label>

                    <select
                        id="memory-category"
                        value={category}
                        onChange={(event) =>
                            setCategory(
                                event.target.value as
                                    | MemoryCategory
                                    | "all",
                            )
                        }
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm capitalize outline-none focus:border-stone-500"
                    >
                        <option value="all">All categories</option>

                        {categories.map((item) => (
                            <option key={item} value={item}>
                                {item}
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-stone-500">
                    {visibleMemories.length}{" "}
                    {visibleMemories.length === 1 ? "memory" : "memories"} found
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
                    Loading memories...
                </div>
            )}

            {isError && (
                <div className="rounded-2xl border border-red-200 bg-white p-6">
                    <p className="text-sm font-medium text-red-700">
                        Could not load memories.
                    </p>

                    <p className="mt-1 text-sm text-stone-500">
                        {error instanceof Error
                            ? error.message
                            : "An unexpected error occurred."}
                    </p>

                    <button
                        type="button"
                        onClick={() => refetch()}
                        className="mt-4 rounded-lg bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700"
                    >
                        Try again
                    </button>
                </div>
            )}

            {!isPending && !isError && visibleMemories.length === 0 && (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
                    <h2 className="text-lg font-medium text-stone-900">
                        {memories.length === 0
                            ? "No memories yet"
                            : "No matching memories"}
                    </h2>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
                        {memories.length === 0
                            ? "Continue chatting with your agent and it can extract useful information to remember."
                            : "Try a different search term or change the filters."}
                    </p>

                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            className="mt-4 text-sm font-medium text-stone-800 underline underline-offset-4"
                        >
                            Clear search
                        </button>
                    )}
                </div>
            )}

            {!isPending && !isError && visibleMemories.length > 0 && (
                <section className="grid gap-4 lg:grid-cols-2">
                    {visibleMemories.map((memory) => (
                        <MemoryCard
                            key={memory.id}
                            memory={memory}
                            deleting={
                                deleteMutation.isPending &&
                                deleteMutation.variables === memory.id
                            }
                            confirmingDelete={deleteId === memory.id}
                            onEdit={() => setEditingMemory(memory)}
                            onDelete={() => setDeleteId(memory.id)}
                            onConfirmDelete={() =>
                                void handleDelete(memory.id)
                            }
                            onCancelDelete={() => setDeleteId(null)}
                        />
                    ))}
                </section>
            )}

            {editingMemory && (
                <MemoryEditor
                    key={editingMemory.id}
                    memory={editingMemory}
                    saving={updateMutation.isPending}
                    onClose={() => setEditingMemory(null)}
                    onSave={handleSave}
                />
            )}
        </main>
    );
}
