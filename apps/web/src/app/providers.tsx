
"use client";

import {
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";

import { useState } from "react";
import { NotificationProvider } from "@/components/notifications/notification-provider";

interface ProvidersProps {
    children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        staleTime: 30 * 1000,
                        refetchOnWindowFocus: false,
                        retry: 1,
                    },
                    mutations: {
                        retry: 0,
                    },
                },
            }),
    );

    return (
        <QueryClientProvider client={queryClient}>
            {children}
            <NotificationProvider />
        </QueryClientProvider>
    );
}
