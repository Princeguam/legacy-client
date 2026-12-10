import { ArrowRight, CalendarDays, ReceiptText } from 'lucide-react'
import { useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MEETING_LABELS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { useAuth } from '@/context/useAuth'
import { useAccountRead } from '@/hooks/useAccountRead'
import { formatMeetingTime } from '@/lib/meetings'
import { isValidSession } from '@/services/authService'
import { getMeetingOverview } from '@/services/userService'
import { Card } from '@/components/shared/ui/card'
import { Button } from '@/components/shared/Button'
import { CooperativeSections } from '@/components/shared/cooperative/CooperativeNavigation'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useProduct } from '@/components/shared/product/product-context'

export function Cooperative() {
    const { role, basePath, preview } = useProduct()
    const { session } = useAuth()
    const navigate = useNavigate()
    const admin = role === USER_ROLES.admin
    const connectedMeetings = !admin && !preview
    const meetingsPath = `${basePath}/${PAGE_PATHS.meetings}`
    const obligationsPath = `${basePath}/${PAGE_PATHS.obligations}`
    const accessToken = session?.accessToken ?? ''
    const readOverview = useCallback((signal: AbortSignal) => getMeetingOverview(accessToken, signal), [accessToken])
    const overview = useAccountRead(connectedMeetings && isValidSession(session) && session.user.role === role
        ? readOverview : null, String(session?.user.id ?? ''))
    const nextMeeting = overview.data

    return (
        <div className="page-stack">
            <PageHeader title={PAGE_LABELS.cooperative}
                description={admin ? 'Manage meetings, member dues and payments.' : 'Find your next meeting and check the status of your dues payments.'} />
            <CooperativeSections />
            <div className="cooperative-home-grid">
                <Card className="product-card cooperative-home-card">
                    <div className="holding-icon"><CalendarDays aria-hidden="true" /></div>
                    <div className="cooperative-home-card-body">
                        <h2 className="type-title">{admin ? PAGE_LABELS.meetings : 'Active meeting'}</h2>
                        {overview.loading && <PageLoader />}
                        {overview.error && <><p role="alert">{overview.error}</p><RequestRecovery onRetry={overview.retry} /></>}
                        {nextMeeting && <>
                            <p className="type-heading">{nextMeeting.title}</p>
                            <time className="type-label" dateTime={nextMeeting.heldAt}>{formatMeetingTime(nextMeeting.heldAt)} WAT</time>
                        </>}
                        {overview.data === null && <p>No active meeting.</p>}
                        {admin ? <p>Schedule meetings and manage meeting records.</p> : preview && <p>Sign in to see active meetings.</p>}
                    </div>
                    <div className="inline-actions">
                        <Link className="standalone-link type-label" to={meetingsPath}>
                            View all meetings<ArrowRight size={16} aria-hidden="true" />
                        </Link>
                        {nextMeeting && <Button className="meeting-view-action" onClick={() => void navigate(`${meetingsPath}/${nextMeeting.id}`)}>{MEETING_LABELS.view}</Button>}
                    </div>
                </Card>
                <Card className="product-card cooperative-home-card">
                    <div className="holding-icon"><ReceiptText aria-hidden="true" /></div>
                    <div className="cooperative-home-card-body">
                        <h2 className="type-title">{PAGE_LABELS.obligations}</h2>
                        <p>{admin ? 'Publish dues and review member payments.' : 'Submit dues receipts and check the status of your payments.'}</p>
                    </div>
                    <div><Link className="standalone-link type-label" to={obligationsPath}>
                        {admin ? 'Manage dues & charges' : 'View dues & charges'}<ArrowRight size={16} aria-hidden="true" />
                    </Link></div>
                </Card>
            </div>
        </div>
    )
}
