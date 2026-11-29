import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNotificationRead } from '@/hooks/useNotificationRead'
import type { AuthSession } from '@/types/Auth'
import type { ApiNotification } from '@/types/notification'
import { notificationContext } from './notification-context'

export function NotificationProvider({ session, children }: { session: AuthSession | null; children: ReactNode }) {
    const [revision, setRevision] = useState(0)
    const [acknowledged, setAcknowledged] = useState<ReadonlyMap<number, ApiNotification>>(() => new Map())
    const refreshAfterRead = useCallback((items: ApiNotification[]) => {
        const readAt = new Date().toISOString()
        setAcknowledged(current => {
            const next = new Map(current)
            for (const item of items) if (!item.readAt) next.set(item.id, { ...item, readAt })
            return next
        })
        setRevision(value => value + 1)
    }, [])
    const { data, refresh, loading, error } = useNotificationRead(session, { page: 1, pageSize: 1, unreadOnly: true }, revision)

    useEffect(() => {
        if (!session) return
        const onFocus = () => { if (document.visibilityState === 'visible') refresh() }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
    }, [refresh, session])

    return <notificationContext.Provider value={{ session, unread: data?.totalItems ?? null,
        unreadLoading: loading, unreadStale: !!error, revision, acknowledged, refreshUnread: refresh, refreshAfterRead }}>
        {children}
    </notificationContext.Provider>
}
