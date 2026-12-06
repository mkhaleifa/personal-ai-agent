
import type { ReactNode } from "react";

interface EmptyStateProps {
    title: string;
    description: string;
    action?: ReactNode;
    icon?: ReactNode;
}

export function EmptyState({title, description, action, icon,}: EmptyStateProps) {
    return (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
            {icon && (
                <div className="mb-4 text-neutral-400">
                    {icon}
                </div>
            )}

            <h3 className="text-base font-semibold text-neutral-900">
                {title}
            </h3>

            <p className="mt-2 max-w-md text-sm leading-6 text-neutral-500">
                {description}
            </p>

            {action && (
                <div className="mt-5">
                    {action}
                </div>
            )}
        </div>
    );
}
