import { AppSidebar } from "@/components/layout/app-sidebar";
import { DashboardHeader } from "@/components/layout/dashboard-header";

interface DashboardLayoutProps {
    children: React.ReactNode;
}

export default function DashboardLayout({children,}: DashboardLayoutProps) {
    return (
        <div className="flex min-h-screen bg-gray-50">

            <AppSidebar />

            <div className="flex min-w-0 flex-1 flex-col">

                <DashboardHeader />

                <main className="flex-1 overflow-y-auto p-6">

                    {children}

                </main>

            </div>

        </div>
    );
}