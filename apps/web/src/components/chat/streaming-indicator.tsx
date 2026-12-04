export function StreamingIndicator() {
    return (
        <div className="flex items-center gap-2 px-4 py-3 text-sm text-stone-500">
            <span className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-stone-400" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-stone-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-stone-400 [animation-delay:300ms]" />
            </span>
            Assistant is thinking...
        </div>
    );
}