"use client";

import {
    useQuery,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";

import {
    getConversations,
    createConversation,
    deleteConversation,
    updateConversationTitle,
} from "@/services/conversations";

import type {
    CreateConversationInput,
} from "@/types/conversation";

export const conversationKeys = {
    all: ["conversations"] as const,

    detail: (id: string) =>
        ["conversations", id] as const,
};

/**
 * Fetch all conversations.
 */
export function useConversations() {
    return useQuery({
        queryKey: conversationKeys.all,
        queryFn: getConversations,
    });
}

/**
 * Create a conversation.
 */
export function useCreateConversation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (input: CreateConversationInput = {}) =>
            createConversation(input),

        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: conversationKeys.all,
            });
        },
    });
}

/**
 * Delete a conversation.
 */
export function useDeleteConversation() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteConversation,

        onMutate: async (conversationId) => {
            await queryClient.cancelQueries({
                queryKey: conversationKeys.all,
            });

            const previousConversations =
                queryClient.getQueryData(
                    conversationKeys.all,
                );

            queryClient.setQueryData(
                conversationKeys.all,
                (old: Awaited<ReturnType<typeof getConversations>> | undefined) =>
                    old?.filter(
                        (conversation) =>
                            conversation.id !== conversationId,
                    ),
            );

            return { previousConversations };
        },

        onError: (_error, _id, context) => {
            if (context?.previousConversations) {
                queryClient.setQueryData(
                    conversationKeys.all,
                    context.previousConversations,
                );
            }
        },

        onSettled: async () => {
            await queryClient.invalidateQueries({
                queryKey: conversationKeys.all,
            });
        },
    });
}

/** Rename a conversation and refresh its sidebar and chat header data. */
export function useUpdateConversationTitle() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, title }: { id: string; title: string }) =>
            updateConversationTitle(id, title),

        onSuccess: async (conversation) => {
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: conversationKeys.all,
                }),
                queryClient.invalidateQueries({
                    queryKey: conversationKeys.detail(conversation.id),
                }),
            ]);
        },
    });
}
