"use client";

import type { Message } from "@/types/message";
import { useAgentRun } from "@/hooks/use-agent-run";
import { MessageList } from "./message-list";
import { ChatComposer } from "./chat-composer";

interface ChatContainerProps {
    conversationId: string;
    messages: Message[];
}

export function ChatContainer({conversationId, messages,}: ChatContainerProps) {
    const {
        status,
        pending,
        tools,
        context,
        error,
        sendMessage,
        stopRun,
    } = useAgentRun(conversationId);

    const isRunning =
        status === "connecting" ||
        status === "streaming" ||
        status === "cancelling";

    return (
        <div className="flex h-full min-h-0 flex-col">
            <MessageList
                messages={messages}
                pending={pending}
                tools={tools}
                context={context}
                status={status}
                error={error}
            />

            <ChatComposer
                onSend={sendMessage}
                onStop={stopRun}
                isRunning={isRunning}
            />
        </div>
    );
}