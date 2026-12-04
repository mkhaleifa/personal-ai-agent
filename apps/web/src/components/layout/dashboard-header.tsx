"use client";

import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

interface DashboardHeaderProps {
    onMenuClick: () => void;
}

const pageTitles: Record<string, string> = {
    "/chat": "Chat",
    "/memories": "Memories",
    "/knowledge": "Knowledge",
    "/settings": "Settings",
};

export function DashboardHeader({onMenuClick,}: DashboardHeaderProps) {
    const pathname = usePathname();

    const title = pathname.startsWith("/chat/")
        ? "Chat"
        : pageTitles[pathname] ?? "Personal AI Agent";

    return (
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-4 md:px-6">

            <div className="flex items-center gap-3">

                <button
                    type="button"
                    onClick={onMenuClick}
                    aria-label="Open navigation"
                    className="rounded-md p-2 text-stone-600 hover:bg-stone-100 md:hidden">
                    <Menu size={19} />
                </button>

                <h1 className="text-sm font-semibold text-stone-800">
                    {title}
                </h1>

            </div>

            <span className="rounded-md border border-stone-200 px-2.5 py-1 text-xs text-stone-500">
                Development
            </span>

        </header>
    );
}