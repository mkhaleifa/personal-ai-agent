"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
    MessageSquare, Brain, Database, Settings, Bot,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

interface NavigationItem {
    label: string;
    href: string;
    icon: LucideIcon;
}

const navigationItems: NavigationItem[] = [
    {
        label: "Chat",
        href: "/chat",
        icon: MessageSquare,
    },
    {
        label: "Memories",
        href: "/memories",
        icon: Brain,
    },
    {
        label: "Knowledge",
        href: "/knowledge",
        icon: Database,
    },
    {
        label: "Settings",
        href: "/settings",
        icon: Settings,
    },
];

export function AppSidebar() {
    const pathname = usePathname();

    return (
        <aside className="flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white">

            {/* Brand */}
            <div className="flex h-16 items-center gap-3 border-b border-gray-200 px-5">

                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Bot size={21} />
                </div>

                <div>
                    <h1 className="text-sm font-bold text-gray-900">
                        Personal AI Agent
                    </h1>

                    <p className="text-xs text-gray-500">
                        Your intelligent workspace
                    </p>
                </div>

            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-1 px-3 py-5">

                <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Workspace
                </p>

                {navigationItems.map((item) => {
                    const Icon = item.icon;

                    const isActive = pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`
                flex items-center gap-3 rounded-lg px-3 py-2.5
                text-sm font-medium transition-colors
                ${
                                isActive
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                            }
              `}
                        >
                            <Icon size={19} />

                            {item.label}
                        </Link>
                    );
                })}

            </nav>

            {/* Footer */}
            <div className="border-t border-gray-200 p-4">

                <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                        AI
                    </div>

                    <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900">
                            Personal Workspace
                        </p>

                        <p className="text-xs text-gray-500">
                            Development
                        </p>
                    </div>

                </div>

            </div>

        </aside>
    );
}