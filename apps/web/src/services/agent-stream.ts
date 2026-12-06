
import { apiRequest, ApiError } from "@/lib/api-client";
import type { AgentStreamEvent } from "@/types/agent";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface StreamEvent {
    /** Token deltas are live-only SSE events and intentionally have no ID. */
    seq: number | null;
    event: AgentStreamEvent;
}

export interface StreamOptions {
    signal: AbortSignal;
    onEvent: (item: StreamEvent) => void;
}

function getHeaders(): Headers {
    const headers = new Headers();

    headers.set("Accept", "text/event-stream");
    headers.set("Content-Type", "application/json");

    const userId = process.env.NEXT_PUBLIC_DEV_USER_ID;

    if (userId) {
        headers.set("x-user-id", userId);
    }
    return headers;
}

async function throwResponseError(response: Response): Promise<never> {
    let message = `Request failed with status ${response.status}`;

    try {
        const body = (await response.json()) as {
            message?: string;
            error?: string;
        };

        message = body.message ?? body.error ?? message;
    } catch {
        // Keep the fallback message if the response isn't JSON.
    }

    throw new ApiError(message, response.status);
}

function parseSseFrame(
    frame: string,
    onEvent: (item: StreamEvent) => void
): void {
    let id: string | undefined;
    let eventName: string | undefined;
    const dataLines: string[] = [];

    for (const line of frame.split(/\r?\n/)) {
        if (!line || line.startsWith(":")) {
            continue;
        }

        const separatorIndex = line.indexOf(":");

        const field =
            separatorIndex === -1
                ? line
                : line.slice(0, separatorIndex);

        let value =
            separatorIndex === -1
                ? ""
                : line.slice(separatorIndex + 1);

        // SSE removes one optional leading space after the colon.
        if (value.startsWith(" ")) {
            value = value.slice(1);
        }

        switch (field) {
            case "id":
                id = value;
                break;

            case "event":
                eventName = value;
                break;

            case "data":
                dataLines.push(value);
                break;
        }
    }

    if (dataLines.length === 0) {
        return;
    }

    const parsed: unknown = JSON.parse(dataLines.join("\n"));

    if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("type" in parsed)
    ) {
        throw new Error("Received an invalid agent event.");
    }

    const agentEvent = parsed as AgentStreamEvent;

    if (id !== undefined && !/^\d+$/.test(id)) {
        throw new Error("Received an SSE event with an invalid sequence ID.");
    }

    if (id === undefined && agentEvent.type !== "token") {
        throw new Error("Received a non-token SSE event without a sequence ID.");
    }

    if (eventName && eventName !== agentEvent.type) {
        throw new Error(
            `SSE event name "${eventName}" does not match its payload type "${agentEvent.type}".`
        );
    }

    onEvent({
        seq: id === undefined ? null : Number(id),
        event: agentEvent,
    });
}

async function consumeSse(
    response: Response,
    options: StreamOptions
): Promise<void> {
    if (!response.body) {
        throw new Error("The server did not provide a streaming response.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";

    const processFrames = (flush = false) => {
        const frames = buffer.split(/\r?\n\r?\n/);

        // The last segment may be an incomplete frame.
        buffer = flush ? "" : frames.pop() ?? "";

        for (const frame of frames) {
            if (frame.trim()) {
                parseSseFrame(frame, options.onEvent);
            }
        }

        // Process a final frame if the server closed without a blank line.
        if (flush && buffer.trim()) {
            parseSseFrame(buffer, options.onEvent);
        }
    };

    try {
        while (true) {
            if (options.signal.aborted) {
                return;
            }

            const { value, done } = await reader.read();

            if (done) {
                buffer += decoder.decode();
                processFrames(true);
                return;
            }

            buffer += decoder.decode(value, { stream: true });
            processFrames();
        }
    } finally {
        reader.releaseLock();
    }
}

async function openStream(
    url: string,
    options: StreamOptions,
    init: RequestInit
): Promise<void> {
    const headers = getHeaders();

    new Headers(init.headers).forEach((value, key) => {
        headers.set(key, value);
    });

    const response = await fetch(url, {
        ...init,
        headers,
        signal: options.signal,
    });

    if (!response.ok) {
        await throwResponseError(response);
    }

    await consumeSse(response, options);
}

export async function startAgentRunStream(
    conversationId: string,
    message: string,
    options: StreamOptions
): Promise<void> {
    const url =
        `${API_URL}/api/conversations/` +
        `${encodeURIComponent(conversationId)}/agent-runs/stream`;

    await openStream(
        url,
        options,
        {
            method: "POST",
            body: JSON.stringify({ message }),
        }
    );
}

export async function resumeAgentRunStream(
    runId: string,
    afterSeq: number,
    options: StreamOptions
): Promise<void> {
    const url =
        `${API_URL}/api/agent-runs/` +
        `${encodeURIComponent(runId)}/events`;

    await openStream(
        url,
        options,
        {
            method: "GET",
            headers: {
                "Last-Event-ID": String(afterSeq),
            },
        }
    );
}

export async function cancelAgentRun(
    runId: string
): Promise<void> {
    await apiRequest(
        `/api/agent-runs/${encodeURIComponent(runId)}/cancel`,
        {
            method: "POST",
        }
    );
}
