
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            gcTime: 1000 * 60 * 12, // 12 minutes GC (TanStack Query v5) to free inactive tab RAM
            refetchOnWindowFocus: false, // Prevent burst refetches & re-renders when switching back from Zalo
            refetchOnReconnect: true,
            structuralSharing: true,
            retry: 1,
        },
    },
});
