"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "personal-agent:send-on-enter";
const EVENT_NAME = "personal-agent:chat-preferences-changed";

export function useSendOnEnter() {
    const subscribe = (callback: () => void) => {
        window.addEventListener(EVENT_NAME, callback);
        window.addEventListener("storage", callback);
        return () => {
            window.removeEventListener(EVENT_NAME, callback);
            window.removeEventListener("storage", callback);
        };
    };
    const getSnapshot = () => localStorage.getItem(STORAGE_KEY) !== "false";
    const sendOnEnter = useSyncExternalStore(subscribe, getSnapshot, () => true);

    function updateSendOnEnter(enabled: boolean) {
        localStorage.setItem(STORAGE_KEY, String(enabled));
        window.dispatchEvent(new Event(EVENT_NAME));
    }

    return { sendOnEnter, setSendOnEnter: updateSendOnEnter };
}
