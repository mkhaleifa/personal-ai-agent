
import { apiRequest } from "@/lib/api-client";

import type {
    Conversation,
    CreateConversationInput,
} from "@/types/conversation";

interface ApiResponse<T> {
    data: T;
}
import type {Message} from "@/types/message";

export interface ConversationDetails {
    conversation: Conversation;
    messages: Message[];
}

export async function getConversations(): Promise<Conversation[]> {
    const response = await apiRequest<ApiResponse<Conversation[]>>(
        "/api/conversations"
    );

    return response.data;
}

export async function createConversation(
    input: CreateConversationInput = {}
): Promise<Conversation> {
    const response = await apiRequest<ApiResponse<Conversation>>(
        "/api/conversations",
        {
            method: "POST",
            body: JSON.stringify(input),
        }
    );

    return response.data;
}

export async function updateConversationTitle(
    id: string,
    title: string,
): Promise<Conversation> {
    const response = await apiRequest<ApiResponse<Conversation>>(
        `/api/conversations/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            body: JSON.stringify({ title }),
        },
    );

    return response.data;
}

export async function getConversation(
    id: string
): Promise<ConversationDetails> {
    const response = await apiRequest<ApiResponse<ConversationDetails>>(
        `/api/conversations/${encodeURIComponent(id)}`
    );

    return response.data;
}

export async function deleteConversation(id: string): Promise<void> {
    await apiRequest<void>(
        `/api/conversations/${encodeURIComponent(id)}`,
        {
            method: "DELETE",
        }
    );
}

export async function getConversationMessages(
    conversationId: string,
): Promise<Message[]> {
    const response = await apiRequest<ApiResponse<Message[]>>(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    );

    return response.data;
}
