import { MarkdownContent } from "./markdown-content";

interface MessageItemProps {
    role: "user" | "assistant";
    content: string;
}

export function MessageItem({role, content,}: MessageItemProps) {
    const isUser = role === "user";

    return (
        <div
            className={`flex w-full ${
                isUser ? "justify-end" : "justify-start"
            }`}
        >
            <div
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-7 ${
                    isUser
                        ? "bg-stone-100 text-stone-900"
                        : "text-stone-800"
                }`}
            >
                {!isUser && (
                    <p className="mb-2 text-xs font-semibold text-stone-500">
                        Assistant
                    </p>
                )}
                {isUser ? content : <MarkdownContent content={content} />}
            </div>
        </div>
    );
}
