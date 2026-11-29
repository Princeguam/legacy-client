import { BellOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { APP_LOCALE, COMMON_LABELS, NOTIFICATION_MESSAGES } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { useNotifications } from '@/context/notification-context'
import { useNotificationRead } from '@/hooks/useNotificationRead'
import { notify } from '@/lib/notify'
import { prioritizeNotificationHistory } from '@/lib/notifications'
import { readPage } from '@/lib/pagination'
import { markAllNotificationsRead, markNotificationRead } from '@/services/userService'
import { Button } from '@/components/shared/Button'
import { NotificationList } from '@/components/shared/notifications/NotificationList'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { Card } from '@/components/shared/ui/card'

const number = new Intl.NumberFormat(APP_LOCALE)
const pageSize = PAGE_SIZES.notifications

export function NotificationsPage() {
    const { session, unread, revision, acknowledged, refreshUnread, refreshAfterRead } = useNotifications()
    const [params, setParams] = useSearchParams()
    const page = readPage(params.get('page'))
    const { data, loading, error, refresh } = useNotificationRead(session, { page: 1, pageSize, all: true }, revision)
    const items = useMemo(() => prioritizeNotificationHistory(data?.pageData ?? [], acknowledged), [data, acknowledged])
    const [pending, setPending] = useState<number | 'all' | null>(null)
    const controller = useRef<AbortController | null>(null)
    const pagination = useRef<HTMLElement>(null)
    const history = useRef<HTMLElement>(null)
    const busy = loading || !!error || pending !== null
    const canMarkAll = unread === null ? items.some(item => item.readAt === null) : unread > 0
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
    const currentPage = Math.min(page, totalPages)
    const offset = (currentPage - 1) * pageSize
    const pageItems = items.slice(offset, offset + pageSize)

    useEffect(() => () => controller.current?.abort(), [])
    useEffect(() => {
        if (!data || loading || error) return
        if (page === currentPage) return
        const next = new URLSearchParams(params)
        if (currentPage === 1) next.delete('page')
        else next.set('page', String(currentPage))
        setParams(next, { replace: true })
    }, [data, loading, error, page, currentPage, params, setParams])

    function changePage(next: number) {
        pagination.current?.focus({ preventScroll: true })
        const query = new URLSearchParams(params)
        if (next === 1) query.delete('page')
        else query.set('page', String(next))
        setParams(query)
    }

    function refreshList() { refresh(); refreshUnread() }

    async function read(id: number | 'all') {
        if (!session || busy || controller.current) return
        const request = new AbortController()
        controller.current = request
        setPending(id)
        try {
            if (id === 'all') await markAllNotificationsRead(session.accessToken, request.signal)
            else await markNotificationRead(session.accessToken, id, request.signal)
            if (!request.signal.aborted) {
                refreshAfterRead(id === 'all' ? items : items.filter(item => item.id === id))
                history.current?.focus({ preventScroll: true })
                notify.success(id === 'all' ? NOTIFICATION_MESSAGES.allReadSaved : NOTIFICATION_MESSAGES.readSaved)
            }
        } catch (error) {
            if (!request.signal.aborted) notify.error(error, NOTIFICATION_MESSAGES.updateFailed)
        } finally {
            controller.current = null
            if (!request.signal.aborted) setPending(null)
        }
    }

    return <div className="page-stack">
        <PageHeader title={NOTIFICATION_MESSAGES.title} description={NOTIFICATION_MESSAGES.description} actions={session && <>
            <Button variant="outline" disabled={loading || pending !== null} onClick={refreshList}>{COMMON_LABELS.refresh}</Button>
            {canMarkAll && <Button variant="outline" disabled={loading || !!error || (pending !== null && pending !== 'all')}
                loading={pending === 'all'} onClick={() => void read('all')}>{NOTIFICATION_MESSAGES.markAllRead}</Button>}
        </>} />
        <Card ref={history} tabIndex={-1} className="product-card notification-history" aria-label={NOTIFICATION_MESSAGES.title} aria-busy={loading || pending !== null || undefined}>
            {error && <div className="settings-form"><p role="alert">{error}</p><RequestRecovery onRetry={refreshList} stale={!!data || items.length > 0} /></div>}
            {loading && !data && items.length === 0 && <PageLoader />}
            {pageItems.length > 0 && <NotificationList items={pageItems} busy={busy} pending={pending} onRead={id => void read(id)} />}
            {data && items.length === 0 && !loading && !error && <div className="empty-state"><BellOff aria-hidden="true" /><p>{NOTIFICATION_MESSAGES.empty}</p></div>}
            {!session && <div className="empty-state"><BellOff aria-hidden="true" /><p>No account notifications in this preview.</p></div>}
            {pageItems.length > 0 && <div className="pagination">
                <p className="type-label" role="status">{number.format(offset + 1)}–{number.format(offset + pageItems.length)} of {number.format(items.length)} notifications</p>
                <nav ref={pagination} tabIndex={-1} className="pagination-controls" aria-label="Notification pagination">
                    <Button variant="outline" disabled={busy || currentPage <= 1} onClick={() => changePage(currentPage - 1)}>{COMMON_LABELS.previous}</Button>
                    <span className="type-label" aria-current="page">Page {number.format(currentPage)} of {number.format(totalPages)}</span>
                    <Button variant="outline" disabled={busy || currentPage >= totalPages} onClick={() => changePage(currentPage + 1)}>{COMMON_LABELS.next}</Button>
                </nav>
            </div>}
        </Card>
    </div>
}
