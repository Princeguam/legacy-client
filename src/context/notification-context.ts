import { createContext, useContext } from 'react'
import type { AuthSession } from '@/types/Auth'
import type { ApiNotification } from '@/types/notification'

type NotificationContextValue = {
    session: AuthSession | null
    unread: number | null
    unreadLoading: boolean
    unreadStale: boolean
    revision: number
    acknowledged: ReadonlyMap<number, ApiNotification>
    refreshUnread: () => void
    refreshAfterRead: (items: ApiNotification[]) => void
}

export const notificationContext = createContext<NotificationContextValue | null>(null)

export function useNotifications() {
    const context = useContext(notificationContext)
    if (!context) throw new Error('Notification provider is missing.')
    return context
}
