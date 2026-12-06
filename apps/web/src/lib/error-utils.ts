
import { ApiError } from "@/lib/api-client";

export function getErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        switch (error.status) {
            case 400:
                return "The request contains invalid information.";

            case 401:
                return "Your session is not authorized. Please sign in again.";

            case 403:
                return "You do not have permission to perform this action.";

            case 404:
                return "The requested resource could not be found.";

            case 409:
                return "This operation conflicts with existing data.";

            case 413:
                return "The uploaded file is too large.";

            case 422:
                return error.message || "The submitted data could not be processed.";

            case 429:
                return "Too many requests. Please wait and try again.";

            default:
                if (error.status >= 500) {
                    return "The server encountered a problem. Please try again later.";
                }

                return error.message || "The request failed.";
        }
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "An unexpected error occurred.";
}
