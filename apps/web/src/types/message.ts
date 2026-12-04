export type MessageRole =
    | "system"
    | "user"
    | "assistant"
    | "tool";

export interface Message {
    id: string;
    conversationId: string;
    role: "system" | "user" | "assistant" | "tool";
    content: string;
    metadata: Record<string, unknown>;
    createdAt: string;
}