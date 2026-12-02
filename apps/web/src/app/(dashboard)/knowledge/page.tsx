import { Database } from "lucide-react";

export default function KnowledgePage() {
    return (
        <div className="space-y-4">

            <div>
                <h1 className="text-2xl font-bold text-gray-900">
                    Knowledge Base
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    Manage your documents and uploaded knowledge.
                </p>
            </div>

            <div className="flex min-h-[50vh] flex-col items-center justify-center">

                <Database size={40} className="text-blue-500" />

                <p className="mt-4 text-gray-500">
                    Knowledge dashboard will be implemented in Stage 6.
                </p>

            </div>

        </div>
    );
}