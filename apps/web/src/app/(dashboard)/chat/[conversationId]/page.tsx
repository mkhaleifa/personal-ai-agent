"use client";

import { Suspense, use } from "react";

import { useQuery } from "@tanstack/react-query";

import { getConversation } from "@/services/conversations";

import { conversationKeys } from "@/hooks/use-conversations";

import { ChatContainer } from "@/components/chat/chat-container";

interface ConversationPageProps {
    params: Promise<{
        conversationId: string;
    }>;
}

function ConversationLoading() {
    return (
        <div className="flex min-h-full flex-col">
            <div className="border-b border-stone-200 bg-white px-6 py-4">
                <div className="h-4 w-36 animate-pulse rounded bg-stone-100" />
            </div>

            <div className="flex flex-1 items-center justify-center">
                <p className="text-sm text-stone-500">
                    Loading conversation...
                </p>
            </div>
        </div>
    );
}

export default function ConversationPage({
                                             params,
                                         }: ConversationPageProps) {
    return (
        <Suspense fallback={<ConversationLoading />}>
            <ConversationContent params={params} />
        </Suspense>
    );
}

function ConversationContent({
                                 params,
                             }: ConversationPageProps) {
    const { conversationId } = use(params);

    const {
        data,
        isLoading,
        isError,
    } = useQuery({
        queryKey: conversationKeys.detail(conversationId),
        queryFn: () => getConversation(conversationId),
    });

    if (isLoading) {
        return <ConversationLoading />;
    }

    if (isError || !data) {
        return (
            <div className="flex min-h-full items-center justify-center p-8">
                <div className="text-center">
                    <h2 className="font-semibold text-stone-900">
                        Conversation unavailable
                    </h2>

                    <p className="mt-2 text-sm text-stone-500">
                        This conversation could not be loaded.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full min-h-0 flex-col">
            <header className="border-b border-stone-200 bg-white px-6 py-4">
                <h2 className="text-sm font-semibold text-stone-900">
                    {data.conversation.title || "New conversation"}
                </h2>

                <p className="mt-1 text-xs text-stone-500">
                    Personal AI Assistant
                </p>
            </header>

            <ChatContainer
                conversationId={conversationId}
                messages={data.messages}
            />
        </div>
    );
}