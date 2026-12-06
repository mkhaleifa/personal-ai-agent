
interface LoadingStateProps {
    label?: string;
}

export function LoadingState({label = "Loading...",}: LoadingStateProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            className="flex min-h-[220px] flex-col items-center justify-center gap-3"
        >
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-neutral-200 border-t-neutral-800" />
            <p className="text-sm text-neutral-500">{label}</p>
        </div>
    );
}
