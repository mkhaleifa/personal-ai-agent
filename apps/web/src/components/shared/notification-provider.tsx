
"use client";

import {
    createContext,
    useCallback,
    useContext,
    useState,
    type ReactNode,
} from "react";

import { getErrorMessage } from "@/lib/error-utils";

type NotificationType = "success" | "error" | "info";

interface Notification {
    id: number;
    type: NotificationType;
    message: string;
}

interface NotificationContextValue {
    notify: (type: NotificationType, message: string) => void;
    success: (message: string) => void;
    error: (error: unknown) => void;
    info: (message: string) => void;
}

const NotificationContext =
    createContext<NotificationContextValue | null>(null);

export function NotificationProvider({
                                         children,
                                     }: {
    children: ReactNode;
}) {
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const notify = useCallback(
        (type: NotificationType, message: string) => {
            const id = Date.now() + Math.random();

            setNotifications((current) => [
                ...current,
                { id, type, message },
            ]);

            // Automatically remove the notification after 4 seconds.
            // The timeout is intentionally local to this notification.
            setTimeout(() => {
                setNotifications((current) =>
                    current.filter((item) => item.id !== id)
                );
            }, 4000);
        },
        []
    );

    const success = useCallback(
        (message: string) => notify("success", message),
        [notify]
    );

    const error = useCallback(
        (value: unknown) => notify("error", getErrorMessage(value)),
        [notify]
    );

    const info = useCallback(
        (message: string) => notify("info", message),
        [notify]
    );

    return (
        <NotificationContext.Provider
            value={{ notify, success, error, info }}
        >
            {children}

            <div
                aria-live="polite"
                aria-relevant="additions"
                className="fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
            >
                {notifications.map((notification) => (
                    <div
                        key={notification.id}
                        role={
                            notification.type === "error"
                                ? "alert"
                                : "status"
                        }
                        className={`rounded-lg border bg-white px-4 py-3 text-sm shadow-lg ${
                            notification.type === "success"
                                ? "border-green-200 text-green-800"
                                : notification.type === "error"
                                    ? "border-red-200 text-red-800"
                                    : "border-neutral-200 text-neutral-800"
                        }`}
                    >
                        {notification.message}
                    </div>
                ))}
            </div>
        </NotificationContext.Provider>
    );
}

export function useNotifications() {
    const context = useContext(NotificationContext);

    if (!context) {
        throw new Error(
            "useNotifications must be used inside NotificationProvider"
        );
    }

    return context;
}
