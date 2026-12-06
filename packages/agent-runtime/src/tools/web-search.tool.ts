import { z } from "zod";
import type { ToolDefinition } from "./types.js";

const schema = z.object({ query: z.string().trim().min(2).max(400) }).strict();

export const webSearchTool: ToolDefinition<typeof schema> = {
    name: "search_web",
    description: "Search the public web for current information. Read-only: returns short snippets and source URLs, never opens accounts or changes anything. Cite the returned URLs in your answer.",
    inputSchema: schema,
    parameters: { type: "object", properties: { query: { type: "string", minLength: 2, maxLength: 400, description: "A focused web search query" } }, required: ["query"], additionalProperties: false },
    timeoutMs: 10_000,
    async execute({ query }, context) {
        const key = process.env.TAVILY_API_KEY;
        if (!key) throw new Error("Web search is not configured (set TAVILY_API_KEY)");
        const response = await fetch("https://api.tavily.com/search", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ api_key: key, query, search_depth: "basic", max_results: 5, include_answer: false, include_raw_content: false }),
            signal: AbortSignal.any([context.signal, AbortSignal.timeout(9_000)]),
        });
        if (!response.ok) throw new Error(`Web search provider returned ${response.status}`);
        const data = await response.json() as { results?: Array<{ title?: string; url?: string; content?: string; score?: number }> };
        return (data.results ?? []).slice(0, 5).map(({ title, url, content }) => ({ title: title?.slice(0, 300) ?? "Web result", url, snippet: content?.slice(0, 1200) ?? "" }));
    },
};
