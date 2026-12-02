import { Brain } from "lucide-react";

export default function MemoriesPage() {
    return (
        <div className="space-y-4">

            <div>
                <h1 className="text-2xl font-bold text-gray-900">
                    Your Memories
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    Manage the information your AI agent remembers.
                </p>
            </div>

            <div className="flex min-h-[50vh] flex-col items-center justify-center">

                <Brain size={40} className="text-blue-500" />

                <p className="mt-4 text-gray-500">
                    Memory dashboard will be implemented in Stage 5.
                </p>

            </div>

        </div>
    );
}