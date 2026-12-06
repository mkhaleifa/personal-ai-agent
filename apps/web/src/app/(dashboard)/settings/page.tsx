"use client";

import { useEffect, useState } from "react";
import { Check, CircleHelp, Cpu, Keyboard, RefreshCw, Server, SlidersHorizontal } from "lucide-react";

import { useSendOnEnter } from "@/hooks/use-chat-preferences";

type ApiStatus = "checking" | "online" | "offline";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

function SettingsCard({ icon: Icon, title, description, children }: {
    icon: typeof Server;
    title: string;
    description: string;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="flex items-start gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                    <Icon size={18} />
                </span>
                <div>
                    <h2 className="font-semibold text-stone-900">{title}</h2>
                    <p className="mt-1 text-sm leading-5 text-stone-500">{description}</p>
                </div>
            </div>
            <div className="px-5 py-5 sm:px-6">{children}</div>
        </section>
    );
}

export default function SettingsPage() {
    const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");
    const [checkedAt, setCheckedAt] = useState<string | null>(null);
    const { sendOnEnter, setSendOnEnter } = useSendOnEnter();
    const hasDevelopmentUser = Boolean(process.env.NEXT_PUBLIC_DEV_USER_ID);

    async function checkApi() {
        setApiStatus("checking");
        try {
            const response = await fetch(`${API_URL}/health`, { cache: "no-store" });
            if (!response.ok) throw new Error("API unavailable");
            const health = await response.json() as { status?: string };
            setApiStatus(health.status === "ok" ? "online" : "offline");
        } catch {
            setApiStatus("offline");
        } finally {
            setCheckedAt(new Date().toLocaleTimeString());
        }
    }

    useEffect(() => {
        const controller = new AbortController();
        fetch(`${API_URL}/health`, { cache: "no-store", signal: controller.signal })
            .then(async (response) => {
                if (!response.ok) throw new Error("API unavailable");
                const health = await response.json() as { status?: string };
                setApiStatus(health.status === "ok" ? "online" : "offline");
            })
            .catch((error: unknown) => {
                if (!(error instanceof DOMException && error.name === "AbortError")) setApiStatus("offline");
            })
            .finally(() => setCheckedAt(new Date().toLocaleTimeString()));
        return () => controller.abort();
    }, []);

    const statusLabel = apiStatus === "online" ? "Connected" : apiStatus === "offline" ? "Not reachable" : "Checking…";

    return (
        <div className="mx-auto w-full max-w-5xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
            <header>
                <p className="text-sm font-medium text-stone-500">Workspace</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">Settings</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Manage chat behavior and check the services your assistant depends on.</p>
            </header>

            <div className="grid gap-4 lg:grid-cols-2">
                <SettingsCard icon={Keyboard} title="Chat preferences" description="Choose how the message composer handles the Enter key.">
                    <label className="flex cursor-pointer items-start justify-between gap-4">
                        <span>
                            <span className="block text-sm font-medium text-stone-800">Send with Enter</span>
                            <span className="mt-1 block text-sm leading-5 text-stone-500">When disabled, Enter adds a new line. Use the send button to submit.</span>
                        </span>
                        <input
                            type="checkbox"
                            checked={sendOnEnter}
                            onChange={(event) => setSendOnEnter(event.target.checked)}
                            className="mt-1 h-4 w-4 accent-stone-900"
                            aria-label="Send messages with Enter"
                        />
                    </label>
                    <p className="mt-4 text-xs text-stone-400">Saved in this browser on this device.</p>
                </SettingsCard>

                <SettingsCard icon={Server} title="API connection" description="Check whether the backend health endpoint is responding.">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className={`h-2.5 w-2.5 rounded-full ${apiStatus === "online" ? "bg-emerald-500" : apiStatus === "offline" ? "bg-red-500" : "animate-pulse bg-amber-400"}`} />
                            <span className="text-sm font-medium text-stone-800">{statusLabel}</span>
                            {apiStatus === "online" && <Check size={15} className="text-emerald-600" />}
                        </div>
                        <button type="button" onClick={() => void checkApi()} disabled={apiStatus === "checking"} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50">
                            <RefreshCw size={14} className={apiStatus === "checking" ? "animate-spin" : ""} /> Check again
                        </button>
                    </div>
                    <dl className="mt-5 space-y-3 border-t border-stone-100 pt-4 text-sm">
                        <div className="flex justify-between gap-4"><dt className="text-stone-500">API address</dt><dd className="truncate font-mono text-xs text-stone-700">{API_URL}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-stone-500">Development user</dt><dd className="text-stone-700">{hasDevelopmentUser ? "Configured" : "Not configured"}</dd></div>
                        {checkedAt && <div className="flex justify-between gap-4"><dt className="text-stone-500">Last checked</dt><dd className="text-stone-700">{checkedAt}</dd></div>}
                    </dl>
                    {apiStatus === "offline" && <p role="status" className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">Start the API and confirm its address in <code className="font-mono">NEXT_PUBLIC_API_URL</code>.</p>}
                </SettingsCard>

                <SettingsCard icon={Cpu} title="Agent capabilities" description="Features currently enabled in this project.">
                    <ul className="space-y-3 text-sm text-stone-700">
                        {["Streaming responses", "Memory retrieval", "Document search", "Calculator and current-time tools"].map((feature) => <li key={feature} className="flex items-center gap-2.5"><Check size={15} className="text-emerald-600" />{feature}</li>)}
                    </ul>
                    <p className="mt-4 border-t border-stone-100 pt-4 text-xs leading-5 text-stone-500">Provider and model are configured by the API environment. This page does not expose secret keys or change server settings.</p>
                </SettingsCard>

                <SettingsCard icon={SlidersHorizontal} title="Workspace" description="Your personal agent workspace settings.">
                    <div className="flex items-start gap-3 rounded-xl bg-stone-50 p-4">
                        <CircleHelp size={17} className="mt-0.5 shrink-0 text-stone-500" />
                        <p className="text-sm leading-6 text-stone-600">Your conversations, memories, and uploaded knowledge are associated with the configured development user.</p>
                    </div>
                </SettingsCard>
            </div>
        </div>
    );
}
