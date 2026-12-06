"use client";
import { useLayoutEffect, useRef } from "react";
import type { Message } from "@/types/message";
import type {
    AgentRunStatus,
    PendingMessages,
    RetrievedContext,
    ToolActivity,
} from "@/types/agent";

import { MessageItem } from "./message-item";
import { StreamingIndicator } from "./streaming-indicator";
import { ToolActivity as ToolActivityView } from "./tool-activity";

interface MessageListProps {
    messages: Message[];
    pending: PendingMessages | null;
    status: AgentRunStatus;
    tools: ToolActivity[];
    context: RetrievedContext | null;
    error: string | null;
}

export function MessageList({messages, pending, status, tools, context, error,}: MessageListProps) {
    const visibleMessages = messages.filter(
        (message) =>
            message.role === "user" ||
            message.role === "assistant",
    );

    const messagesRef = useRef<HTMLDivElement>(null);
    const latestMessage = visibleMessages.at(-1)?.content;
    const toolState = tools.map((tool) => tool.status).join(",");

    useLayoutEffect(() => {
        const element = messagesRef.current;
        if (element) {
            element.scrollTop = element.scrollHeight;
        }
    }, [
        latestMessage,
        pending?.user.content,
        pending?.assistantContent,
        toolState,
        error,
        status,
    ]);

    return (
        <div
            ref={messagesRef}
            className="mx-auto min-h-0 w-full max-w-4xl flex-1 flex-col gap-6 overflow-y-auto px-4 py-8 sm:px-6">
            {visibleMessages.length === 0 && !pending && (
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                    <h2 className="text-lg font-semibold text-stone-900">
                        How can I help you today?
                    </h2>

                    <p className="mt-2 max-w-md text-sm leading-6 text-stone-500">
                        Ask a question, explore an idea, or search your
                        personal knowledge.
                    </p>
                </div>
            )}

            {visibleMessages.map((message) => (
                <MessageItem
                    key={message.id}
                    role={message.role as "user" | "assistant"}
                    content={message.content}
                />
            ))}

            {pending && (
                <>
                    <MessageItem
                        role="user"
                        content={pending.user.content}
                    />

                    <div className="w-full">
                        <ToolActivityView
                            tools={tools}
                            context={context}
                        />

                        {pending.assistantContent ? (
                            <MessageItem
                                role="assistant"
                                content={pending.assistantContent}
                            />
                        ) : (
                            <StreamingIndicator />
                        )}
                    </div>
                </>
            )}

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {status === "cancelled" && (
                <p className="text-center text-xs text-stone-500">
                    Generation stopped.
                </p>
            )}
        </div>
    );
}