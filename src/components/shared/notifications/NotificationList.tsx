import { BadgeCheck, BanknoteArrowDown, CircleX, MessageSquareText, ReceiptText, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NOTIFICATION_MESSAGES, NOTIFICATION_TYPE_LABELS } from '@/constants/strings'
import { formatNotificationAge, formatNotificationDate, notificationDestination } from '@/lib/notifications'
import type { ApiNotification } from '@/types/notification'
import { Button } from '@/components/shared/Button'
import { useProduct } from '@/components/shared/product/product-context'
import './notification-panel.css'

const appearance = {
    Deposit: { Icon: BanknoteArrowDown, tone: 'info' },
    Deposit_Approved: { Icon: BadgeCheck, tone: 'success' },
    Deposit_Rejected: { Icon: CircleX, tone: 'danger' },
    Dues: { Icon: ReceiptText, tone: 'brand' },
    Fine: { Icon: TriangleAlert, tone: 'warning' },
    General: { Icon: MessageSquareText, tone: 'info' },
} as const

export function NotificationList({ items, now, onNavigate, onRead, pending, busy = false }: {
    items: ApiNotification[]
    now?: number
    onNavigate?: () => void
    onRead?: (id: number) => void
    pending?: number | 'all' | null
    busy?: boolean
}) {
    const { basePath, role } = useProduct()
    return <ul className="notification-list" role="list">
        {items.map(item => {
            const { Icon, tone } = appearance[item.type]
            const destination = notificationDestination(item.link, basePath, role)
            const timestamp = formatNotificationDate(item.created)
            return <li className="notification-row" key={item.id}>
                <span className="notification-type-icon" data-tone={tone}>
                    <Icon aria-hidden="true" /><span className="sr-only">{NOTIFICATION_TYPE_LABELS[item.type]}</span>
                </span>
                <div className="notification-content">
                    <h3 className="type-label">{destination ? <Link to={destination} onClick={onNavigate}>{item.title}</Link> : item.title}</h3>
                    <p className="notification-body">{item.body}</p>
                    <time className="type-caption" dateTime={item.created} title={timestamp}>
                        {now === undefined ? timestamp : <><span aria-hidden="true">{formatNotificationAge(item.created, now)}</span><span className="sr-only">{timestamp}</span></>}
                    </time>
                    {onRead && !item.readAt && <div><Button variant="ghost" disabled={busy && pending !== item.id}
                        loading={pending === item.id} aria-label={`${NOTIFICATION_MESSAGES.markRead}: ${item.title}`} onClick={() => onRead(item.id)}>
                        {NOTIFICATION_MESSAGES.markRead}
                    </Button></div>}
                </div>
                {!item.readAt && <span className="notification-unread"><span className="sr-only">Unread</span></span>}
            </li>
        })}
    </ul>
}
