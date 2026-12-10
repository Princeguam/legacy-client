import { useLocation } from 'react-router-dom'
import { PAGE_LABELS, PAGE_PATHS } from '@/constants/strings'
import { useProduct } from '@/components/shared/product/product-context'
import { BackLink, CooperativeSections } from '@/components/shared/cooperative/CooperativeNavigation'
import { MeetingEmptyState } from '@/components/shared/cooperative/MeetingEmptyState'
import { MeetingsList } from '@/components/shared/cooperative/MeetingsList'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { useAuth } from '@/context/useAuth'
import { isValidSession } from '@/services/authService'
import { MeetingRecordDetails } from '@/components/shared/cooperative/MeetingRecordDetails'

export function Meetings() {
    const { role, preview } = useProduct()
    const { session } = useAuth()
    if (!preview && isValidSession(session) && session.user.role === role) {
        return <MeetingsList key={`${session.user.id}:${session.accessToken}`} session={session} />
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.meetings} />
        <CooperativeSections />
        <MeetingEmptyState />
    </div>
}

export function MeetingDetails() {
    const { basePath, role, preview } = useProduct()
    const { session } = useAuth()
    const location = useLocation()
    if (!preview && isValidSession(session) && session.user.role === role) {
        return <MeetingRecordDetails key={`${session.user.id}:${session.accessToken}`} session={session} />
    }

    const parent = { pathname: `${basePath}/${PAGE_PATHS.meetings}`, search: location.state?.listSearch ?? '' }
    return <div className="page-stack">
        <PageHeader title="Meeting unavailable" />
        <BackLink to={parent}>Back to meetings</BackLink>
    </div>
}
