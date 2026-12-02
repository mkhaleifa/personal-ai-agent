const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
    constructor(message: string, public status: number, public details?: unknown,) {
        super(message);
        this.name = "ApiError";
    }
}

interface ApiErrorResponse {
    message?: string;
    error?: string;
}

export async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(options.headers);

    const isFormData =
        typeof FormData !== "undefined" &&
        options.body instanceof FormData;

    if (options.body && !isFormData && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    // Development-only compatibility with our existing API.
    const devUserId = process.env.NEXT_PUBLIC_DEV_USER_ID;

    if (devUserId) {
        headers.set("x-user-id", devUserId);
    }

    const response = await fetch(
        `${API_URL}${endpoint}`,
        {
            ...options,
            headers,
        },
    );

    if (!response.ok) {
        const errorBody: ApiErrorResponse = await response
            .json()
            .catch(() => ({}));

        throw new ApiError(
            errorBody.message ??
            errorBody.error ??
            `Request failed with status ${response.status}`,
            response.status,
            errorBody,
        );
    }

    if (response.status === 204) {
        return undefined as T;
    }

    if (response.status === 205) {
        return undefined as T;
    }

    return response.json() as Promise<T>;
}