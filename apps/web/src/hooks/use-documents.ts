
"use client";

import {
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";

import {
    deleteDocument,
    getDocument,
    getDocuments,
    uploadDocument,
} from "@/services/documents";

export const documentKeys = {
    all: ["documents"] as const,

    lists: () => [...documentKeys.all, "list"] as const,

    details: () => [...documentKeys.all, "detail"] as const,

    detail: (id: string) =>
        [...documentKeys.details(), id] as const,
};

export function useDocuments() {
    return useQuery({
        queryKey: documentKeys.lists(),
        queryFn: getDocuments,

        // Refresh while any document is still processing.
        refetchInterval: (query) => {
            const documents = query.state.data ?? [];

            return documents.some(
                (document) => document.status === "processing",
            )
                ? 2000
                : false;
        },
    });
}

export function useDocument(documentId: string) {
    return useQuery({
        queryKey: documentKeys.detail(documentId),
        queryFn: () => getDocument(documentId),
        enabled: Boolean(documentId),

        refetchInterval: (query) =>
            query.state.data?.status === "processing"
                ? 2000
                : false,
    });
}

export function useUploadDocument() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: uploadDocument,

        onSuccess: async (result) => {
            queryClient.setQueryData(
                documentKeys.detail(result.document.id),
                result.document,
            );

            await queryClient.invalidateQueries({
                queryKey: documentKeys.lists(),
            });
        },
    });
}

export function useDeleteDocument() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteDocument,

        onSuccess: async (_, documentId) => {
            queryClient.removeQueries({
                queryKey: documentKeys.detail(documentId),
            });

            await queryClient.invalidateQueries({
                queryKey: documentKeys.all,
            });
        },
    });
}
