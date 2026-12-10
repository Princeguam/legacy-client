import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { COMMON_LABELS, MEETING_LABELS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { DeleteMeeting } from '@/components/shared/cooperative/DeleteMeeting'
import { BackLink } from '@/components/shared/cooperative/CooperativeNavigation'
import { MeetingStatus } from '@/components/shared/cooperative/MeetingStatus'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useProduct } from '@/components/shared/product/product-context'
import { Alert } from '@/components/shared/ui/alert'
import { Card } from '@/components/shared/ui/card'
import { useAccountRead } from '@/hooks/useAccountRead'
import { useMeetingTime } from '@/hooks/useMeetingTime'
import { formatMeetingTime } from '@/lib/meetings'
import { validAccountId } from '@/lib/transactions'
import { getMeeting } from '@/services/userService'
import { getAdminMeeting } from '@/services/adminService'
import type { AuthSession } from '@/types/Auth'
import type { AdminMeeting, MeetingDetails } from '@/types/meeting'
import { FinalizeMeeting } from './FinalizeMeeting'
import { JoinMeeting } from './JoinMeeting'
import { MeetingEditor } from './MeetingEditor'
import { MeetingAttendanceRecords } from './MeetingAttendanceRecords'

export function MeetingRecordDetails({ session }: { session: AuthSession }) {
    const { basePath } = useProduct()
    const { meetingId } = useParams()
    const location = useLocation()
    const navigate = useNavigate()
    const [attendanceRefresh, setAttendanceRefresh] = useState(0)
    const id = meetingId && /^[1-9]\d*$/.test(meetingId) ? Number(meetingId) : 0
    const admin = session.user.role === USER_ROLES.admin
    const read = useCallback((signal: AbortSignal) => admin
        ? getAdminMeeting(session, id, signal)
        : getMeeting(session.accessToken, id, signal), [admin, session, id])
    const validId = validAccountId(id)
    const { data, loading, error, retry } = useAccountRead<MeetingDetails | AdminMeeting>(
        validId ? read : null, String(session.user.id), undefined, { keepData: true },
    )
    const [acknowledged, setAcknowledged] = useState<{ read: typeof read; meeting: AdminMeeting } | null>(null)
    const adminMeeting = data && 'description' in data ? data : null
    const adminRecord = adminMeeting && !adminMeeting.finalizedAt && acknowledged?.read === read
        ? acknowledged.meeting : adminMeeting
    const meeting = adminRecord ?? data
    const now = useMeetingTime(meeting?.heldAt)
    const parent = { pathname: `${basePath}/${PAGE_PATHS.meetings}`, search: admin ? location.search : location.state?.listSearch ?? '' }

    function refreshMeeting() {
        retry()
        setAttendanceRefresh(value => value + 1)
    }

    return <div className="page-stack">
        <PageHeader title={meeting?.title ?? PAGE_LABELS.meetingDetails}
            description={admin ? 'Meeting schedule, access, and attendance.' : 'Meeting schedule and access.'}
            actions={adminRecord && <>
                <MeetingEditor key={adminRecord.id} meeting={adminRecord} session={session} onSaved={refreshMeeting} />
                {!loading && !error && !adminRecord.attendanceCount && <DeleteMeeting meeting={adminRecord} session={session}
                    onDeleted={() => void navigate(parent, { replace: true })} />}
            </>} />
        <BackLink to={parent}>Back to meetings</BackLink>
        {loading && !meeting && <PageLoader />}
        {!validId && <Alert tone="info" title="Meeting unavailable">Choose a meeting from the list to view its details.</Alert>}
        {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
        {meeting && <Card className="product-card">
            <div className="card-heading"><h2 className="type-title">{PAGE_LABELS.meetingDetails}</h2><MeetingStatus meeting={meeting} now={now} /></div>
            <dl className="detail-list">
                <div><dt>Scheduled for</dt><dd><time dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time></dd></div>
                {meeting.finalizedAt && <div><dt>Finalized</dt><dd><time dateTime={meeting.finalizedAt}>{formatMeetingTime(meeting.finalizedAt)} WAT</time></dd></div>}
                <div><dt>{MEETING_LABELS.attendance}</dt><dd>{meeting.attendanceCount ?? COMMON_LABELS.notProvided}</dd></div>
            </dl>
            {adminRecord?.description && <p className="cooperative-description">{adminRecord.description}</p>}
            <div className="inline-actions">
                {!meeting.finalizedAt && meeting.meetingUrl && <JoinMeeting key={`${meeting.id}:${meeting.heldAt}`} session={session}
                    meetingId={meeting.id} meetingUrl={meeting.meetingUrl} heldAt={meeting.heldAt} now={now}
                    label={admin ? MEETING_LABELS.meet : MEETING_LABELS.join} onJoined={refreshMeeting} />}
            </div>
        </Card>}
        {adminRecord && <MeetingAttendanceRecords session={session} meetingId={adminRecord.id} refresh={attendanceRefresh}
            actions={!loading && !error && !adminRecord.finalizedAt && now >= Date.parse(adminRecord.heldAt) &&
                <FinalizeMeeting key={`${adminRecord.id}:${adminRecord.heldAt}`} session={session} meeting={adminRecord} onFinalized={updated => {
                    setAcknowledged({ read, meeting: updated })
                    refreshMeeting()
                }} />} />}
    </div>
}
