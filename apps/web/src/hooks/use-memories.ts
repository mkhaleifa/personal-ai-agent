
"use client";

import {
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";

import {
    deleteMemory,
    getMemories,
    updateMemory,
} from "@/services/memories";

import type {
    MemoryFilters,
    UpdateMemoryInput,
} from "@/types/memory";

export const memoryKeys = {
    all: ["memories"] as const,

    lists: () => [...memoryKeys.all, "list"] as const,

    list: (filters: MemoryFilters) =>
        [...memoryKeys.lists(), filters] as const,

    details: () => [...memoryKeys.all, "detail"] as const,

    detail: (id: string) =>
        [...memoryKeys.details(), id] as const,
};

export function useMemories(filters: MemoryFilters = {}) {
    return useQuery({
        queryKey: memoryKeys.list(filters),
        queryFn: () => getMemories(filters),
    });
}

export function useMemory(memoryId: string) {
    return useQuery({
        queryKey: memoryKeys.detail(memoryId),
        queryFn: () => getMemoryById(memoryId),
        enabled: Boolean(memoryId),
    });
}

async function getMemoryById(memoryId: string) {
    const { getMemory } = await import("@/services/memories");
    return getMemory(memoryId);
}

export function useUpdateMemory() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({
                         id,
                         input,
                     }: {
            id: string;
            input: UpdateMemoryInput;
        }) => updateMemory(id, input),

        onSuccess: async (result) => {
            queryClient.setQueryData(
                memoryKeys.detail(result.memory.id),
                result.memory,
            );

            await queryClient.invalidateQueries({
                queryKey: memoryKeys.all,
            });
        },
    });
}

export function useDeleteMemory() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (memoryId: string) => deleteMemory(memoryId),

        onSuccess: async (_, memoryId) => {
            queryClient.removeQueries({
                queryKey: memoryKeys.detail(memoryId),
            });

            await queryClient.invalidateQueries({
                queryKey: memoryKeys.all,
            });
        },
    });
}
