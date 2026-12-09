
"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
    Bot,
    MessageSquare,
    Brain,
    Database,
    Settings,
    Plus,
    Search,
    Trash2,
    LoaderCircle,
    PanelLeftClose,
    LogOut,
    Pencil,
    Check,
    X,
} from "lucide-react";

import {
    useConversations,
    useCreateConversation,
    useDeleteConversation,
    useUpdateConversationTitle,
} from "@/hooks/use-conversations";

import type { Conversation } from "@/types/conversation";
import { apiRequest } from "@/lib/api-client";

interface AppSidebarProps {
    onNavigate?: () => void;
    onClose?: () => void;
}

function getConversationGroup(dateValue: string): string {
    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Earlier";
    }

    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    const dateStart = new Date(date);
    dateStart.setHours(0, 0, 0, 0);

    const difference =
        todayStart.getTime() - dateStart.getTime();

    const days = Math.floor(
        difference / (1000 * 60 * 60 * 24),
    );

    if (days === 0) return "Today";

    if (days > 0 && days <= 7) {
        return "Previous 7 days";
    }

    return "Earlier";
}

function ConversationItem({conversation, active, onSelect, onDelete, onRename, deleting,}: {
    conversation: Conversation;
    active: boolean;
    onSelect: () => void;
    onDelete: () => void;
    onRename: (title: string) => Promise<void>;
    deleting: boolean;
}) {
    const [editing, setEditing] = useState(false);
    const [draftTitle, setDraftTitle] = useState(conversation.title || "New conversation");
    const [saving, setSaving] = useState(false);
    const [renameError, setRenameError] = useState(false);

    function startEditing() {
        setDraftTitle(conversation.title || "New conversation");
        setRenameError(false);
        setEditing(true);
    }

    async function saveTitle(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const title = draftTitle.trim();
        if (!title || saving) return;

        setSaving(true);
        setRenameError(false);
        try {
            await onRename(title);
            setEditing(false);
        } catch {
            setRenameError(true);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div
            className={`group flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
                active
                    ? "bg-stone-100 text-stone-950"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-950"
            }`}
        >
            {editing ? (
                <form onSubmit={saveTitle} className="flex min-w-0 flex-1 items-center gap-1 py-1">
                    <input
                        autoFocus
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        maxLength={200}
                        aria-label="Conversation title"
                        className={`h-8 min-w-0 flex-1 rounded border bg-white px-2 text-sm outline-none focus:ring-2 ${
                            renameError ? "border-red-400 focus:ring-red-100" : "border-stone-300 focus:ring-stone-200"
                        }`}
                    />
                    <button
                        type="submit"
                        disabled={!draftTitle.trim() || saving}
                        aria-label="Save conversation title"
                        title="Save title"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-stone-600 hover:bg-stone-200 disabled:opacity-50"
                    >
                        {saving ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={15} />}
                    </button>
                    <button
                        type="button"
                        onClick={() => setEditing(false)}
                        disabled={saving}
                        aria-label="Cancel title edit"
                        title="Cancel"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-stone-500 hover:bg-stone-200"
                    >
                        <X size={15} />
                    </button>
                </form>
            ) : (
                <Link
                    href={`/chat/${conversation.id}`}
                    onClick={onSelect}
                    className="flex min-w-0 flex-1 items-center gap-2 py-1.5"
                >
                    <MessageSquare size={15} className="shrink-0 text-stone-500" />
                    <span className="truncate text-sm">
                        {conversation.title || "New conversation"}
                    </span>
                </Link>
            )}

            {!editing && (
                <button
                    type="button"
                    onClick={startEditing}
                    aria-label={`Rename ${conversation.title || "conversation"}`}
                    title="Rename conversation"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-stone-400 opacity-100 transition hover:bg-stone-200 hover:text-stone-800 focus:opacity-100 focus:outline-none md:opacity-0 md:group-hover:opacity-100"
                >
                    <Pencil size={14} />
                </button>
            )}

            {!editing && <button
                type="button"
                onClick={onDelete}
                disabled={deleting}
                aria-label={`Delete ${conversation.title}`}
                title="Delete conversation"
                className="
                    flex h-7 w-7 shrink-0 items-center justify-center
                    rounded-md text-stone-400 opacity-0
                    transition hover:bg-stone-200 hover:text-red-700
                    focus:opacity-100 focus:outline-none
                    group-hover:opacity-100
                    disabled:cursor-not-allowed
                "
            >
                {deleting ? (
                    <LoaderCircle size={14} className="animate-spin" />
                ) : (
                    <Trash2 size={14} />
                )}
            </button>}
            {renameError && <span role="alert" className="sr-only">Could not rename conversation.</span>}
        </div>
    );
}

export function AppSidebar({onNavigate, onClose,}: AppSidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const queryClient = useQueryClient();

    const [search, setSearch] = useState("");

    const {
        data: conversations = [],
        isLoading,
        isError,
        refetch,
    } = useConversations();

    const createMutation = useCreateConversation();
    const deleteMutation = useDeleteConversation();
    const renameMutation = useUpdateConversationTitle();

    const activeConversationId = pathname.startsWith("/chat/")
        ? pathname.split("/")[2]
        : null;

    const filteredConversations = useMemo(() => {
        return conversations.filter((conversation) =>
            (conversation.title || "New conversation")
                .toLowerCase()
                .includes(search.toLowerCase()),
        );
    }, [conversations, search]);

    const groups = useMemo(() => {
        const result: Record<string, Conversation[]> = {
            Today: [],
            "Previous 7 days": [],
            Earlier: [],
        };

        for (const conversation of filteredConversations) {
            const group = getConversationGroup(
                conversation.updatedAt || conversation.createdAt,
            );

            result[group].push(conversation);
        }

        return result;
    }, [filteredConversations]);

    async function handleNewConversation() {
        try {
            const conversation = await createMutation.mutateAsync({});

            router.push(`/chat/${conversation.id}`);

            onNavigate?.();
        } catch (error) {
            console.error("Failed to create conversation:", error);
        }
    }

    async function handleSignOut() {
        try {
            await apiRequest<void>("/api/auth/logout", { method: "POST" });
        } catch {
            // Clear local user data and return to sign-in even if the API is unreachable.
        } finally {
            queryClient.clear();
            router.replace("/login");
        }
    }

    async function handleDeleteConversation(
        conversation: Conversation,
    ) {
        const confirmed = window.confirm(
            `Delete "${conversation.title || "New conversation"}"? This action cannot be undone.`,
        );

        if (!confirmed) return;

        try {
            await deleteMutation.mutateAsync(conversation.id);

            if (activeConversationId === conversation.id) {
                router.push("/chat");
            }
        } catch (error) {
            console.error("Failed to delete conversation:", error);
        }
    }

    // Sidebar navigation
    const navigation = [
        {
            label: "Memories",
            href: "/memories",
            icon: Brain,
        },
        {
            label: "Knowledge",
            href: "/knowledge",
            icon: Database,
        },
    ];

    return (
        <aside className="
            flex h-full w-64 shrink-0 flex-col
            border-r border-stone-200 bg-white
        ">
            {/* Application identity */}
            <div className="flex h-16 items-center justify-between border-b border-stone-200 px-4">
                <Link
                    href="/chat"
                    onClick={onNavigate}
                    className="flex min-w-0 items-center gap-2.5"
                >
                    <div className="
                        flex h-8 w-8 items-center justify-center
                        rounded-lg bg-stone-900 text-white
                    ">
                        <Bot size={18} />
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-stone-900">
                            Personal Agent
                        </p>

                        <p className="text-xs text-stone-500">
                            Your workspace
                        </p>
                    </div>
                </Link>

                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close sidebar"
                        className="rounded-md p-2 text-stone-500 hover:bg-stone-100 md:hidden"
                    >
                        <PanelLeftClose size={18} />
                    </button>
                )}
            </div>

            {/* New conversation */}
            <div className="p-3">
                <button
                    type="button"
                    onClick={handleNewConversation}
                    disabled={createMutation.isPending}
                    className="
                        flex w-full items-center justify-center gap-2
                        rounded-lg bg-stone-900 px-3 py-2.5
                        text-sm font-medium text-white
                        transition hover:bg-stone-700
                        disabled:cursor-not-allowed disabled:opacity-60
                    "
                >
                    {createMutation.isPending ? (
                        <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                        <Plus size={17} />
                    )}

                    New conversation
                </button>

                {createMutation.isError && (
                    <p className="mt-2 text-xs text-red-600">
                        Could not create conversation. Please try again.
                    </p>
                )}
            </div>

            {/* Conversation search */}
            <div className="px-3 pb-3">
                <div className="
                    flex items-center gap-2 rounded-lg
                    border border-stone-200 bg-stone-50 px-3
                ">
                    <Search size={15} className="text-stone-400" />

                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search conversations"
                        aria-label="Search conversations"
                        className="
                            h-9 min-w-0 flex-1 bg-transparent
                            text-sm text-stone-900 outline-none
                            placeholder:text-stone-400
                        "
                    />
                </div>
            </div>

            {/* Conversation history */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3">
                <p className="
                    mb-2 px-2 text-xs font-medium uppercase
                    tracking-wider text-stone-400
                ">
                    Conversations
                </p>

                {isLoading && (
                    <div className="space-y-3 px-2 py-3">
                        <div className="h-3 w-3/4 animate-pulse rounded bg-stone-100" />
                        <div className="h-3 w-1/2 animate-pulse rounded bg-stone-100" />
                        <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
                    </div>
                )}

                {isError && (
                    <div className="px-2 py-3">
                        <p className="text-xs text-red-600">
                            Unable to load conversations.
                        </p>

                        <button
                            type="button"
                            onClick={() => refetch()}
                            className="mt-2 text-xs font-medium text-stone-700 underline"
                        >
                            Try again
                        </button>
                    </div>
                )}

                {!isLoading &&
                    !isError &&
                    filteredConversations.length === 0 && (
                        <p className="px-2 py-4 text-xs leading-5 text-stone-400">
                            {search
                                ? "No matching conversations."
                                : "Your conversations will appear here."}
                        </p>
                    )}

                {!isLoading &&
                    !isError &&
                    Object.entries(groups).map(([group, items]) => {
                        if (items.length === 0) return null;

                        return (
                            <div key={group} className="mb-4">
                                <p className="
                                    mb-1 px-2 py-1 text-xs
                                    font-medium text-stone-400
                                ">
                                    {group}
                                </p>

                                <div className="space-y-0.5">
                                    {items.map((conversation) => (
                                        <ConversationItem
                                            key={conversation.id}
                                            conversation={conversation}
                                            active={
                                                activeConversationId === conversation.id
                                            }
                                            deleting={
                                                deleteMutation.isPending &&
                                                deleteMutation.variables === conversation.id
                                            }
                                            onSelect={() => onNavigate?.()}
                                            onDelete={() =>
                                                handleDeleteConversation(conversation)
                                            }
                                            onRename={async (title) => {
                                                await renameMutation.mutateAsync({ id: conversation.id, title });
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })}
            </div>

            {/* Bottom navigation */}
            <div className="border-t border-stone-200 p-3">
                <div className="space-y-1">
                    {navigation.map((item) => {
                        const Icon = item.icon;

                        const active =
                            pathname === item.href ||
                            pathname.startsWith(`${item.href}/`);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={onNavigate}
                                className={`
                                    flex items-center gap-3 rounded-md px-3 py-2
                                    text-sm transition-colors
                                    ${
                                    active
                                        ? "bg-stone-100 font-medium text-stone-900"
                                        : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                                }
                                `}
                            >
                                <Icon size={17} />
                                {item.label}
                            </Link>
                        );
                    })}

                    <Link
                        href="/settings"
                        onClick={onNavigate}
                        className={`
                            flex items-center gap-3 rounded-md px-3 py-2
                            text-sm transition-colors
                            ${
                            pathname === "/settings"
                                ? "bg-stone-100 font-medium text-stone-900"
                                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                        }
                        `}
                    >
                        <Settings size={17} />
                        Settings
                    </Link>
                    <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
                    >
                        <LogOut size={17} />
                        Sign out
                    </button>
                </div>

                <div className="mt-3 border-t border-stone-100 pt-3">
                    <p className="px-2 text-xs text-stone-400">
                        Personal AI Agent · Development
                    </p>
                </div>
            </div>
        </aside>
    );
}
