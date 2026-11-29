import { Bell } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { APP_LOCALE, NOTIFICATION_MESSAGES, PAGE_PATHS } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { useNotifications } from '@/context/notification-context'
import { useNotificationRead } from '@/hooks/useNotificationRead'
import { IconButton } from '@/components/shared/Button'
import { NotificationList } from '@/components/shared/notifications/NotificationList'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { useProduct } from './product-context'
import { RequestRecovery } from './RequestRecovery'

const number = new Intl.NumberFormat(APP_LOCALE)

export function Notifications() {
    const { preview, basePath } = useProduct()
    const { session, unread, unreadLoading, unreadStale, revision, refreshUnread } = useNotifications()
    const panelId = useId()
    const panel = useRef<HTMLDivElement>(null)
    const [openedAt, setOpenedAt] = useState<number>()
    const open = openedAt !== undefined
    const recent = useNotificationRead(session, { page: 1, pageSize: PAGE_SIZES.recentNotifications }, revision, open)

    function close() { panel.current?.hidePopover() }

    const countLabel = preview ? '' : unread === null ? (unreadLoading ? ', loading unread count' : ', unread count unavailable')
        : (unread === 0 ? ', no unread notifications' : `, ${number.format(unread)} unread notifications`) + (unreadStale ? ', last loaded count' : '')

    return <>
        <IconButton className="notification-button" label={NOTIFICATION_MESSAGES.title + countLabel}
            aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} popoverTarget={panelId}>
            <Bell aria-hidden="true" />
            {unread !== null && unread > 0 && <span className="notification-count" aria-hidden="true">{number.format(unread)}</span>}
        </IconButton>
        <div ref={panel} id={panelId} className="notification-popover" role="dialog" popover="auto" aria-labelledby={`${panelId}-title`}
            onToggle={event => {
                const shown = event.newState === 'open'
                setOpenedAt(shown ? Date.now() : undefined)
                if (shown && session) { refreshUnread(); recent.refresh() }
            }}>
            <header className="notification-popover-header">
                <h2 className="type-title" id={`${panelId}-title`}>{NOTIFICATION_MESSAGES.title}</h2>
                <Link className="standalone-link type-label" to={`${basePath}/${PAGE_PATHS.notifications}`} onClick={close}>{NOTIFICATION_MESSAGES.seeAll}</Link>
            </header>
            <div className="notification-popover-content" tabIndex={0} role="region" aria-label={NOTIFICATION_MESSAGES.recent}
                aria-busy={recent.loading || undefined}>
                {recent.error && <div className="notification-popover-message"><p role="alert">{recent.error}</p>
                    <RequestRecovery onRetry={recent.refresh} stale={!!recent.data} /></div>}
                {recent.loading && !recent.data && <div className="notification-popover-message"><PageLoader /></div>}
                {!!recent.data?.count && <NotificationList items={recent.data.pageData} now={openedAt} onNavigate={close} />}
                {recent.data?.count === 0 && !recent.loading && !recent.error && <p className="notification-popover-message">{NOTIFICATION_MESSAGES.empty}</p>}
                {preview && <p className="notification-popover-message">No account notifications in this preview.</p>}
            </div>
        </div>
    </>
}
