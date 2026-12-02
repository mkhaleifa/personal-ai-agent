import { MessageSquare } from "lucide-react";

export default function ChatPage() {
    return (
        <div className="flex min-h-[70vh] flex-col items-center justify-center">

            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                <MessageSquare size={30} />
            </div>

            <h1 className="text-2xl font-bold text-gray-900">
                Your AI Assistant
            </h1>

            <p className="mt-2 max-w-md text-center text-sm text-gray-500">
                Start a conversation with your personal AI agent.
                Your memories and knowledge will help provide
                personalized answers.
            </p>

        </div>
    );
}