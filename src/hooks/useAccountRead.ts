import { useEffect, useState } from "react";
import { API_MESSAGES } from "@/constants/strings";

export function useAccountRead<T>(
    read: ((signal: AbortSignal) => Promise<T>) | null,
    accountKey: string,
    fallback: string = API_MESSAGES.unavailable,
    { keepData = false } = {},
) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<{
        read: typeof read;
        accountKey: string;
        attempt: number;
        data?: T;
        error?: string;
    }>();
    useEffect(() => {
        if (!read) return;
        const controller = new AbortController();
        read(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted)
                    setResult({ read, accountKey, attempt, data });
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted)
                    setResult((previous) => ({
                        read,
                        accountKey,
                        attempt,
                        data:
                            keepData &&
                            previous?.read === read &&
                            previous.accountKey === accountKey
                                ? previous.data
                                : undefined,
                        error:
                            error instanceof Error ? error.message : fallback,
                    }));
            });
        return () => controller.abort();
    }, [read, accountKey, attempt, fallback, keepData]);

    const scoped =
        result?.read === read && result.accountKey === accountKey
            ? result
            : undefined;
    const current = scoped?.attempt === attempt ? scoped : undefined;
    return {
        data: (keepData ? scoped : current)?.data,
        error: current?.error,
        loading: !!read && !current,
        retry: () => setAttempt((value) => value + 1),
    };
}
