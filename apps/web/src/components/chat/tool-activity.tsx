import type {
    RetrievedContext,
    ToolActivity,
} from "@/types/agent";

interface ToolActivityProps {
    tools: ToolActivity[];
    context: RetrievedContext | null;
}

export function ToolActivity({tools, context,}: ToolActivityProps) {
    if (tools.length === 0 && !context) {
        return null;
    }
    return (
        <div className="mb-3 space-y-2 px-4">
            {context && (
                <p className="text-xs text-stone-500">
                    Retrieved {context.memories} memories and{" "}
                    {context.documents} document chunks.
                </p>
            )}

            {tools.map((tool) => (
                <div
                    key={tool.toolCallId}
                    className="flex items-center gap-2 text-xs text-stone-500"
                >
                    <span
                        className={`h-1.5 w-1.5 rounded-full ${
                            tool.status === "running"
                                ? "animate-pulse bg-stone-400"
                                : tool.status === "success"
                                    ? "bg-emerald-600"
                                    : "bg-red-500"
                        }`}
                    />

                    <span>
                        {tool.name}
                    </span>

                    {tool.status === "running" && (
                        <span>Running...</span>
                    )}

                    {tool.status === "success" && (
                        <span>
                            Completed
                            {tool.durationMs !== undefined
                                ? ` in ${tool.durationMs}ms`
                                : ""}
                        </span>
                    )}

                    {tool.status === "failed" && (
                        <span>Failed</span>
                    )}
                </div>
            ))}
        </div>
    );
}