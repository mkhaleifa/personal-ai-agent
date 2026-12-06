
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-client";
import { conversationKeys } from "@/hooks/use-conversations";

import {
    cancelAgentRun,
    resumeAgentRunStream,
    startAgentRunStream,
} from "@/services/agent-stream";

import type {
    AgentRunStatus,
    AgentStreamEvent,
    PendingMessages,
    RetrievedContext,
    ToolActivity,
} from "@/types/agent";

interface UseAgentRunReturn {
    status: AgentRunStatus;
    pending: PendingMessages | null;
    tools: ToolActivity[];
    context: RetrievedContext | null;
    error: string | null;
    sendMessage: (message: string) => Promise<void>;
    stopRun: () => Promise<void>;
    isRunning:boolean
}

const MAX_RECONNECT_ATTEMPTS = 3;

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(new DOMException("Aborted", "AbortError"));
            return;
        }

        const timeout = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, milliseconds);

        function onAbort() {
            clearTimeout(timeout);
            reject(new DOMException("Aborted", "AbortError"));
        }

        signal.addEventListener("abort", onAbort, { once: true });
    });
}

export function useAgentRun(
    conversationId: string
): UseAgentRunReturn {
    const queryClient = useQueryClient();

    const [status, setStatus] = useState<AgentRunStatus>("idle");
    const [pending, setPending] = useState<PendingMessages | null>(null);
    const [tools, setTools] = useState<ToolActivity[]>([]);
    const [context, setContext] = useState<RetrievedContext | null>(null);
    const [error, setError] = useState<string | null>(null);

    const runIdRef = useRef<string | null>(null);
    const lastSeqRef = useRef(0);
    const controllerRef = useRef<AbortController | null>(null);
    const terminalRef = useRef(false);

    const invalidateConversation = useCallback(async () => {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: conversationKeys.detail(conversationId),
            }),
            queryClient.invalidateQueries({
                queryKey: conversationKeys.all,
            }),
        ]);
    }, [conversationId, queryClient]);

    const handleEvent = useCallback(
        (seq: number | null, event: AgentStreamEvent) => {
            // Prevent duplicate processing after reconnecting.
            if (seq !== null && seq <= lastSeqRef.current) {
                return;
            }

            if (seq !== null) lastSeqRef.current = seq;

            switch (event.type) {
                case "run_started": {
                    runIdRef.current = event.runId;
                    setStatus("streaming");
                    break;
                }

                case "context_retrieved": {
                    setContext({
                        memories: event.memories,
                        documents: event.documents,
                    });
                    break;
                }

                case "token": {
                    setPending((current) => {
                        if (!current) return current;

                        return {
                            ...current,
                            assistantContent:
                                current.assistantContent + event.text,
                        };
                    });
                    break;
                }

                case "tool_start": {
                    setTools((current) => {
                        if (
                            current.some(
                                (tool) =>
                                    tool.toolCallId === event.toolCallId
                            )
                        ) {
                            return current;
                        }

                        return [
                            ...current,
                            {
                                toolCallId: event.toolCallId,
                                name: event.name,
                                status: "running",
                            },
                        ];
                    });
                    break;
                }

                case "tool_end": {
                    setTools((current) =>
                        current.map((tool) =>
                            tool.toolCallId === event.toolCallId
                                ? {
                                    ...tool,
                                    status: event.success
                                        ? "success"
                                        : "failed",
                                    durationMs: event.durationMs,
                                }
                                : tool
                        )
                    );
                    break;
                }

                case "done": {
                    terminalRef.current = true;
                    runIdRef.current = event.runId;
                    setStatus("completed");

                    void invalidateConversation().finally(() => {
                        setPending(null);
                    });
                    break;
                }

                case "cancelled": {
                    terminalRef.current = true;
                    setStatus("cancelled");

                    void invalidateConversation().finally(() => {
                        setPending(null);
                    });
                    break;
                }

                case "error": {
                    terminalRef.current = true;
                    setStatus("error");
                    setError(event.message);

                    void invalidateConversation().finally(() => {
                        setPending(null);
                    });
                    break;
                }
            }
        },
        [invalidateConversation]
    );

    const sendMessage = useCallback(
        async (message: string) => {
            const trimmedMessage = message.trim();

            if (!trimmedMessage || controllerRef.current) {
                return;
            }

            setStatus("connecting");
            setError(null);
            setTools([]);
            setContext(null);

            runIdRef.current = null;
            lastSeqRef.current = 0;
            terminalRef.current = false;

            const controller = new AbortController();
            controllerRef.current = controller;

            setPending({
                user: {
                    id: crypto.randomUUID(),
                    role: "user",
                    content: trimmedMessage,
                    createdAt: new Date().toISOString(),
                },
                assistantContent: "",
            });

            try {
                let isInitialRequest = true;
                let reconnectAttempts = 0;

                while (
                    !terminalRef.current &&
                    !controller.signal.aborted
                    ) {
                    try {
                        if (isInitialRequest) {
                            await startAgentRunStream(
                                conversationId,
                                trimmedMessage,
                                {
                                    signal: controller.signal,
                                    onEvent: ({ seq, event }) => {
                                        if (event.type === "run_started") {
                                            isInitialRequest = false;
                                        }

                                        handleEvent(seq, event);
                                    },
                                }
                            );

                            isInitialRequest = false;
                        } else {
                            const runId = runIdRef.current;

                            if (!runId) {
                                throw new Error(
                                    "Cannot resume the stream because the run ID has not been received."
                                );
                            }

                            await resumeAgentRunStream(
                                runId,
                                lastSeqRef.current,
                                {
                                    signal: controller.signal,
                                    onEvent: ({ seq, event }) => {
                                        handleEvent(seq, event);
                                    },
                                }
                            );
                        }

                        // A clean connection close without a terminal
                        // event means we should attempt to resume.
                        if (!terminalRef.current) {
                            throw new Error(
                                "The stream closed before the run finished."
                            );
                        }
                    } catch (streamError) {
                        if (controller.signal.aborted) {
                            break;
                        }

                        if (terminalRef.current) {
                            break;
                        }

                        // Before run_started, we do not know the run ID.
                        // We cannot safely resume the initial POST.
                        if (!runIdRef.current) {
                            throw streamError;
                        }

                        reconnectAttempts += 1;

                        if (
                            reconnectAttempts > MAX_RECONNECT_ATTEMPTS
                        ) {
                            throw streamError;
                        }

                        setStatus("connecting");

                        await wait(
                            reconnectAttempts * 1000,
                            controller.signal
                        );
                    }
                }

                if (
                    !terminalRef.current &&
                    !controller.signal.aborted
                ) {
                    throw new Error(
                        "The agent stream ended without a terminal event."
                    );
                }
            } catch (streamError) {
                if (controller.signal.aborted) {
                    return;
                }

                const message =
                    streamError instanceof Error
                        ? streamError.message
                        : "Something went wrong while running the agent.";

                setStatus("error");
                setError(message);

                await invalidateConversation();
                setPending(null);
            } finally {
                if (controllerRef.current === controller) {
                    controllerRef.current = null;
                }
            }
        },
        [conversationId, handleEvent, invalidateConversation]
    );

    const stopRun = useCallback(async () => {
        const runId = runIdRef.current;

        if (!runId || terminalRef.current) {
            return;
        }

        setStatus("cancelling");
        setError(null);

        try {
            await cancelAgentRun(runId);

            // Keep the stream open so we can receive "cancelled".
        } catch (cancelError) {
            if (
                cancelError instanceof ApiError &&
                cancelError.status === 409
            ) {
                terminalRef.current = true;
                runIdRef.current = null;

                setStatus("idle");
                setError(
                    "This run is no longer active. The conversation has been refreshed."
                );

                await invalidateConversation();
                setPending(null);
                return;
            }

            setError(
                cancelError instanceof Error
                    ? cancelError.message
                    : "Failed to cancel the agent run."
            );

            setStatus("streaming");
        }
    }, [invalidateConversation]);

    useEffect(() => {
        return () => {
            // This closes the browser connection only.
            // It does not cancel the backend run.
            controllerRef.current?.abort();
        };
    }, []);

    return {
        status,
        pending,
        tools,
        context,
        error,
        sendMessage,
        stopRun,
        isRunning:
            status === "connecting" ||
            status === "streaming" ||
            status === "cancelling",
    };
}
