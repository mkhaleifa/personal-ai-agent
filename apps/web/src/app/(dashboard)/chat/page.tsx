import {
    ArrowDown,
    ArrowRight,
    Brain,
    Calculator,
    Clock3,
    FileSearch,
    Globe2,
    MessageSquareText,
    Sparkles,
    Wrench,
} from "lucide-react";

const steps = [
    {
        number: "01",
        title: "Understand",
        detail: "Loads your conversation history.",
        icon: MessageSquareText,
    },
    {
        number: "02",
        title: "Find context",
        detail: "Looks for relevant memories and document excerpts.",
        icon: FileSearch,
    },
    {
        number: "03",
        title: "Generate",
        detail: "Uses the language model to prepare a response.",
        icon: Brain,
    },
    {
        number: "04",
        title: "Use tools",
        detail: "Can calculate, check the time, search, or manage reminders.",
        icon: Wrench,
    },
    {
        number: "05",
        title: "Respond",
        detail: "Streams the answer and saves it to your conversation.",
        icon: Sparkles,
    },
];

const capabilities = [
    {
        icon: FileSearch,
        title: "Your knowledge",
        detail: "Ask questions about documents you uploaded.",
    },
    {
        icon: Globe2,
        title: "Web research",
        detail: "Look up current information and include source links.",
    },
    {
        icon: Clock3,
        title: "Time and reminders",
        detail: "Check local time or keep track of a task.",
    },
    {
        icon: Calculator,
        title: "Useful tools",
        detail: "Calculate numbers and handle everyday questions.",
    },
];

export default function ChatPage() {
    return (
        <main className="min-h-full overflow-y-auto bg-stone-50 px-5 py-10 sm:px-8 lg:px-12">
            <div className="mx-auto max-w-6xl">
                <section className="rounded-3xl border border-stone-200 bg-white px-6 py-10 shadow-sm sm:px-10 lg:px-14">
                    <div className="mx-auto max-w-3xl text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-900 text-white">
                            <Sparkles className="h-7 w-7" />
                        </div>

                        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-stone-500">
                            Your personal workspace
                        </p>

                        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
                            Meet your Personal AI Agent
                        </h1>

                        <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-stone-600">
                            Ask questions, explore your uploaded knowledge, and
                            get help with everyday tasks. Your agent can find
                            relevant context and use tools when they help.
                        </p>
                    </div>

                    <section className="mt-12">
                        <div className="mb-6 text-center">
                            <h2 className="text-xl font-semibold text-stone-900">
                                How the agent works
                            </h2>
                            <p className="mt-2 text-sm text-stone-500">
                                Each message moves through a clear workflow.
                            </p>
                        </div>

                        <div className="grid gap-3 md:grid-cols-5">
                            {steps.map((step, index) => {
                                const Icon = step.icon;

                                return (
                                    <div key={step.number} className="relative">
                                        <article className="h-full rounded-2xl border border-stone-200 bg-stone-50 p-5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-semibold tracking-widest text-stone-400">
                                                    {step.number}
                                                </span>
                                                <Icon className="h-5 w-5 text-stone-700" />
                                            </div>

                                            <h3 className="mt-5 font-semibold text-stone-900">
                                                {step.title}
                                            </h3>
                                            <p className="mt-2 text-sm leading-6 text-stone-600">
                                                {step.detail}
                                            </p>
                                        </article>

                                        {index < steps.length - 1 && (
                                            <>
                                                <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-stone-400 md:block" />
                                                <ArrowDown className="mx-auto my-1 h-4 w-4 text-stone-300 md:hidden" />
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <p className="mt-4 text-center text-xs text-stone-500">
                            If a tool is needed, the agent runs it and uses the
                            result before finishing its response.
                        </p>
                    </section>

                    <section className="mt-12">
                        <div className="mb-5">
                            <h2 className="text-xl font-semibold text-stone-900">
                                What you can do
                            </h2>
                            <p className="mt-2 text-sm text-stone-500">
                                A few ways your agent can help.
                            </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {capabilities.map((capability) => {
                                const Icon = capability.icon;

                                return (
                                    <article
                                        key={capability.title}
                                        className="rounded-2xl border border-stone-200 p-5"
                                    >
                                        <Icon className="h-5 w-5 text-stone-700" />
                                        <h3 className="mt-4 font-semibold text-stone-900">
                                            {capability.title}
                                        </h3>
                                        <p className="mt-2 text-sm leading-6 text-stone-600">
                                            {capability.detail}
                                        </p>
                                    </article>
                                );
                            })}
                        </div>
                    </section>

                    <div className="mt-12 flex flex-col items-center rounded-2xl bg-stone-100 px-6 py-7 text-center">
                        <MessageSquareText className="h-6 w-6 text-stone-700" />
                        <h2 className="mt-3 font-semibold text-stone-900">
                            Ready to start?
                        </h2>
                        <p className="mt-2 max-w-lg text-sm leading-6 text-stone-600">
                            Select a conversation from the sidebar to continue,
                            or choose <strong>+ New conversation</strong> to
                            start a new chat.
                        </p>
                    </div>
                </section>

                <p className="mt-5 text-center text-xs text-stone-400">
                    Personal AI Agent · Your conversations and knowledge workspace
                </p>
            </div>
        </main>
    );
}