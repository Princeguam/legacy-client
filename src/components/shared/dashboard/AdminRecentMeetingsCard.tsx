import { useCallback } from 'react'
import { DASHBOARD_ACTIVITY_LIMIT } from '@/constants/values'
import { formatMeetingTime } from '@/lib/meetings'
import { useAccountRead } from '@/hooks/useAccountRead'
import { getDashboardMeetings } from '@/services/adminService'
import type { AuthSession } from '@/types/Auth'
import { Card } from '@/components/shared/ui/card'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import '@/components/shared/cooperative/cooperative.css'

export function AdminRecentMeetingsCard({ session }: { session: AuthSession }) {
    const read = useCallback((signal: AbortSignal) => getDashboardMeetings(session, signal), [session])
    const { data, loading, error, retry } = useAccountRead(read, String(session.user.id))
    const meetings = data?.slice(0, DASHBOARD_ACTIVITY_LIMIT) ?? []

    return <Card className="product-card" aria-busy={loading || undefined}>
        <h2 className="type-title">Recent meetings</h2>
        <p className="type-label">Meetings you created</p>
        {loading && <PageLoader />}
        {error && <><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></>}
        {data && (meetings.length ? <ul className="cooperative-list" role="list">
            {meetings.map(meeting => <li key={meeting.id} className="cooperative-list-item">
                <h3 className="type-body">{meeting.title}</h3>
                <time className="type-label" dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time>
            </li>)}
        </ul> : <p role="status">No meetings to show yet.</p>)}
    </Card>
}
