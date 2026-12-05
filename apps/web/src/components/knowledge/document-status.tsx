
import type { DocumentStatus } from "@/types/document";

const statusStyles: Record<DocumentStatus, string> = {
    processing: "bg-amber-50 text-amber-800",
    ready: "bg-green-50 text-green-800",
    failed: "bg-red-50 text-red-800",
};

const statusLabels: Record<DocumentStatus, string> = {
    processing: "Processing",
    ready: "Ready",
    failed: "Failed",
};

export function DocumentStatusBadge({
                                        status,
                                    }: {
    status: DocumentStatus;
}) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${statusStyles[status]}`}
        >
            {statusLabels[status]}
        </span>
    );
}
