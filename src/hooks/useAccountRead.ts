import { useEffect, useState } from 'react'
import { API_MESSAGES } from '@/constants/strings'

export function useAccountRead<T>(read: ((signal: AbortSignal) => Promise<T>) | null, accountKey: string, fallback: string = API_MESSAGES.unavailable) {
    const [attempt, setAttempt] = useState(0)
    const [result, setResult] = useState<{ read: typeof read; accountKey: string; attempt: number; data?: T; error?: string }>()
    useEffect(() => {
        if (!read) return
        const controller = new AbortController()
        read(controller.signal).then(data => {
            if (!controller.signal.aborted) setResult({ read, accountKey, attempt, data })
        }).catch((error: unknown) => {
            if (!controller.signal.aborted) setResult({ read, accountKey, attempt, error: error instanceof Error ? error.message : fallback })
        })
        return () => controller.abort()
    }, [read, accountKey, attempt, fallback])

    const current = result?.read === read && result.accountKey === accountKey && result.attempt === attempt ? result : undefined
    return { data: current?.data, error: current?.error, loading: !!read && !current, retry: () => setAttempt(value => value + 1) }
}
