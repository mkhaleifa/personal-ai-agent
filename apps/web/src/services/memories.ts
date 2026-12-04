
import { apiRequest } from "@/lib/api-client";

import type {
    Memory,
    MemoryFilters,
    UpdateMemoryInput,
    UpdateMemoryResponse,
} from "@/types/memory";

export async function getMemories(
    filters: MemoryFilters = {},
): Promise<Memory[]> {
    const params = new URLSearchParams();

    if (filters.kind) {
        params.set("kind", filters.kind);
    }

    if (filters.category) {
        params.set("category", filters.category);
    }

    params.set("limit", String(filters.limit ?? 100));

    const response = await apiRequest<{ data: Memory[] }>(
        `/api/memories?${params.toString()}`,
    );

    return response.data;
}

export async function getMemory(
    memoryId: string,
): Promise<Memory> {
    const response = await apiRequest<{ data: Memory }>(
        `/api/memories/${encodeURIComponent(memoryId)}`,
    );

    return response.data;
}

export async function updateMemory(
    memoryId: string,
    input: UpdateMemoryInput,
): Promise<UpdateMemoryResponse> {
    const response = await apiRequest<{
        data: UpdateMemoryResponse;
    }>(
        `/api/memories/${encodeURIComponent(memoryId)}`,
        {
            method: "PATCH",
            body: JSON.stringify(input),
        },
    );

    return response.data;
}

export async function deleteMemory(
    memoryId: string,
): Promise<void> {
    await apiRequest<void>(
        `/api/memories/${encodeURIComponent(memoryId)}`,
        {
            method: "DELETE",
        },
    );
}
