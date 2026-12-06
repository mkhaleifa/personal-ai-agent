"use client";
import { Suspense, useState } from "react";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { NotificationProvider } from "@/components/notifications/notification-provider";

interface DashboardLayoutProps {
    children: React.ReactNode;
}

function SidebarFallback() {
    return (
        <aside className="
      hidden h-full w-64 shrink-0
      border-r border-stone-200 bg-white
      md:block
    ">
            <div className="h-16 border-b border-stone-200" />
        </aside>
    );
}

function HeaderFallback() {
    return (
        <header className="
      flex h-14 shrink-0 items-center
      border-b border-stone-200 bg-white px-6
    ">
            <div className="h-4 w-20 animate-pulse rounded bg-stone-100" />
        </header>
    );
}

export default function DashboardLayout({
                                            children,
                                        }: DashboardLayoutProps) {
    const [mobileSidebarOpen, setMobileSidebarOpen] =
        useState(false);

    function closeSidebar() {
        setMobileSidebarOpen(false);
    }

    return (
        <div className="flex h-dvh overflow-hidden bg-stone-50">

            {/* Sidebar */}
            <div
                className={`
          fixed inset-0 z-50 md:static md:z-auto
          ${mobileSidebarOpen ? "visible" : "invisible md:visible"}
        `}
            >
                <button
                    type="button"
                    aria-label="Close navigation"
                    onClick={closeSidebar}
                    className={`
            absolute inset-0 bg-black/30
            transition-opacity md:hidden
            ${
                        mobileSidebarOpen
                            ? "opacity-100"
                            : "pointer-events-none opacity-0"
                    }
          `}
                />

                <div
                    className={`
            absolute inset-y-0 left-0 z-10
            transition-transform duration-200
            md:static md:h-full md:translate-x-0
            ${
                        mobileSidebarOpen
                            ? "translate-x-0"
                            : "-translate-x-full"
                    }
          `}
                >
                    <Suspense fallback={<SidebarFallback />}>
                        <AppSidebar
                            onNavigate={closeSidebar}
                            onClose={closeSidebar}
                        />
                    </Suspense>
                </div>
            </div>

            {/* Main application */}
            <div className="flex min-w-0 flex-1 flex-col">

                <Suspense fallback={<HeaderFallback />}>
                    <DashboardHeader
                        onMenuClick={() => setMobileSidebarOpen(true)}
                    />
                </Suspense>

                <main className="min-h-0 flex-1 overflow-y-auto">
                    {children}
                </main>

            </div>
        </div>
    );
}