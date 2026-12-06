
interface ErrorStateProps {
    title?: string;
    message: string;
    onRetry?: () => void;
    retrying?: boolean;
}

export function ErrorState({title = "Something went wrong", message, onRetry, retrying = false,}: ErrorStateProps) {
    return (
        <div
            role="alert"
            className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-red-200 bg-white px-6 py-10 text-center"
        >
            <h3 className="font-semibold text-neutral-900">
                {title}
            </h3>

            <p className="mt-2 max-w-md text-sm text-neutral-500">
                {message}
            </p>

            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    disabled={retrying}
                    className="mt-5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {retrying ? "Retrying..." : "Try again"}
                </button>
            )}
        </div>
    );
}
