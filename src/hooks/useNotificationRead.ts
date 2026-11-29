import { useCallback, useEffect, useState } from 'react'
import { NOTIFICATION_MESSAGES } from '@/constants/strings'
import { getNotifications, getUnreadNotifications } from '@/services/userService'
import type { AuthSession } from '@/types/Auth'
import type { NotificationListQuery, NotificationsResponseData } from '@/types/notification'

export function useNotificationRead(session: AuthSession | null, { page, pageSize, unreadOnly, all }: NotificationListQuery,
    revision: number, enabled = true) {
    const accessToken = session?.accessToken
    const accountId = session?.user.id
    const scope = `${accessToken}:${accountId}`
    const [attempt, setAttempt] = useState(0)
    const request = `${scope}:${page}:${pageSize}:${unreadOnly ?? false}:${all ?? false}:${revision}:${attempt}`
    const [result, setResult] = useState<{ request: string; scope: string; data?: NotificationsResponseData; error?: string }>()
    const refresh = useCallback(() => setAttempt(value => value + 1), [])

    useEffect(() => {
        if (!enabled || !accessToken || accountId === undefined) return
        const controller = new AbortController()
        const read = unreadOnly && !all
            ? getUnreadNotifications(accessToken, accountId, page, controller.signal, pageSize)
            : getNotifications(accessToken, accountId, { page, pageSize, unreadOnly, all }, controller.signal)
        read.then(data => {
            if (!controller.signal.aborted) setResult({ request, scope, data })
        }).catch((error: unknown) => {
            if (!controller.signal.aborted) setResult(previous => ({ request, scope,
                data: previous?.scope === scope ? previous.data : undefined,
                error: error instanceof Error ? error.message : NOTIFICATION_MESSAGES.unavailable,
            }))
        })
        return () => controller.abort()
    }, [enabled, accessToken, accountId, page, pageSize, unreadOnly, all, request, scope])

    const current = result?.request === request
    return {
        data: result?.scope === scope ? result.data : undefined,
        loading: enabled && !!session && !current,
        error: current ? result?.error : undefined,
        refresh,
    }
}
