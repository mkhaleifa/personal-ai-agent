"use client";

import { useState } from "react";
import { useSendOnEnter } from "@/hooks/use-chat-preferences";

import {
    ArrowUp,
    Square,
} from "lucide-react";

interface ChatComposerProps {
    onSend: (message: string) => void;
    onStop: () => void;
    isRunning: boolean;
}

export function ChatComposer({onSend, onStop, isRunning,}: ChatComposerProps) {
    const [message, setMessage] = useState("");
    const { sendOnEnter } = useSendOnEnter();

    function handleSubmit(
        event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        const content = message.trim();

        if (!content || isRunning) {
            return;
        }

        onSend(content);
        setMessage("");
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="border-t border-stone-200 bg-white px-4 py-4 sm:px-6"
        >
            <div className="mx-auto flex max-w-4xl items-end gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
                <textarea
                    value={message}
                    onChange={(event) =>
                        setMessage(event.target.value)
                    }
                    onKeyDown={(event) => {
                        if (
                            event.key === "Enter" && sendOnEnter &&
                            !event.shiftKey
                        ) {
                            event.preventDefault();
                            event.currentTarget.form?.requestSubmit();
                        }
                    }}
                    placeholder="Message your assistant..."
                    rows={1}
                    disabled={isRunning}
                    className="max-h-40 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-stone-900 outline-none placeholder:text-stone-400 disabled:opacity-60"
                />

                {isRunning ? (
                    <button
                        type="button"
                        onClick={onStop}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white transition hover:bg-stone-700"
                        aria-label="Stop generation"
                        title="Stop generation"
                    >
                        <Square size={16} />
                    </button>
                ) : (
                    <button
                        type="submit"
                        disabled={!message.trim()}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400"
                        aria-label="Send message"
                        title="Send message"
                    >
                        <ArrowUp size={18} />
                    </button>
                )}
            </div>

            <p className="mx-auto mt-2 max-w-4xl text-center text-xs text-stone-400">
                {sendOnEnter ? "Enter to send · Shift + Enter for a new line" : "Enter for a new line · Use the send button to submit"}
            </p>
        </form>
    );
}
