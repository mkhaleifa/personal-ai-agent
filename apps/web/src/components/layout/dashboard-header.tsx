"use client";

import { usePathname } from "next/navigation";

const pageTitles: Record<string, string> = {
    "/chat": "Chat",
    "/memories": "Memory Management",
    "/knowledge": "Knowledge Base",
    "/settings": "Settings",
};

export function DashboardHeader() {
    const pathname = usePathname();

    const title = pageTitles[pathname] ?? "Personal AI Agent";

    return (
        <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">

            <div>
                <h2 className="text-lg font-semibold text-gray-900">
                    {title}
                </h2>
            </div>

            <div className="flex items-center gap-3">

        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
          Development
        </span>

            </div>

        </header>
    );
}