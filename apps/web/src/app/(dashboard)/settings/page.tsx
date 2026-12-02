import { Settings } from "lucide-react";

export default function SettingsPage() {
    return (
        <div className="space-y-4">

            <h1 className="text-2xl font-bold text-gray-900">
                Settings
            </h1>

            <p className="text-sm text-gray-500">
                Configure your personal AI agent.
            </p>

            <div className="flex min-h-[40vh] items-center justify-center">

                <Settings size={40} className="text-gray-400" />

            </div>

        </div>
    );
}