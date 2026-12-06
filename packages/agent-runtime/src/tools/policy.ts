import type { ToolPolicy } from "./types.js";

export const DEFAULT_TOOL_POLICY: ToolPolicy = {
    allowedTools: [
        "calculate",
        "get_current_time",
        "search_web",
        "search_user_documents",
        "create_reminder",
        "list_reminders",
        "complete_reminder",
    ],

    maxToolCalls: 8,

    timeoutMs: 5000,
};
