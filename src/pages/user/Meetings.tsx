import { useLocation } from 'react-router-dom'
import { MEETING_LABELS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { useProduct } from '@/components/shared/product/product-context'
import { BackLink, CooperativeSections } from '@/components/shared/cooperative/CooperativeNavigation'
import { MeetingEmptyState } from '@/components/shared/cooperative/MeetingEmptyState'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { Card } from '@/components/shared/ui/card'
import { useAuth } from '@/context/useAuth'
import { isValidSession } from '@/services/authService'
import { MemberMeetingDetails, MemberMeetings } from './MemberMeetings'

export function Meetings() {
    const { role, preview } = useProduct()
    const { session } = useAuth()
    const admin = role === USER_ROLES.admin
    if (!preview && !admin && isValidSession(session) && session.user.role === role) {
        return <MemberMeetings session={session} />
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.meetings} />
        <CooperativeSections />
        {admin ? <Card className="product-card"><p>{MEETING_LABELS.preparing}</p></Card> : <MeetingEmptyState />}
    </div>
}

export function MeetingDetails() {
    const { basePath, role, preview } = useProduct()
    const { session } = useAuth()
    const location = useLocation()
    if (!preview && role === USER_ROLES.user && isValidSession(session) && session.user.role === role) {
        return <MemberMeetingDetails session={session} />
    }

    const parent = { pathname: `${basePath}/${PAGE_PATHS.meetings}`, search: location.state?.listSearch ?? '' }
    return <div className="page-stack">
        <PageHeader title="Meeting unavailable" />
        <BackLink to={parent}>Back to meetings</BackLink>
    </div>
}
