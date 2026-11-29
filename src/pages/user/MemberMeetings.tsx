import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Video } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { MEETING_LABELS, MEMBER_MEETING_SORTS, PAGE_LABELS, PAGE_PATHS } from '@/constants/strings'
import { MEETING_STATUS_REFRESH_MS, PAGE_SIZES } from '@/constants/values'
import { Button } from '@/components/shared/Button'
import { BackLink, CooperativeSections } from '@/components/shared/cooperative/CooperativeNavigation'
import { CooperativeFilters, CooperativeFilterSelect } from '@/components/shared/cooperative/CooperativeFilters'
import { CooperativePagination } from '@/components/shared/cooperative/CooperativePagination'
import { MeetingEmptyState } from '@/components/shared/cooperative/MeetingEmptyState'
import { FormField } from '@/components/shared/form-field/form-field'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useProduct } from '@/components/shared/product/product-context'
import { Alert } from '@/components/shared/ui/alert'
import { Badge } from '@/components/shared/ui/badge'
import { Card } from '@/components/shared/ui/card'
import { DateInput } from '@/components/shared/ui/date-input'
import { useAccountRead } from '@/hooks/useAccountRead'
import { readCooperativeOption, useCooperativeQuery } from '@/hooks/useCooperativeQuery'
import { formatMeetingTime } from '@/lib/meetings'
import { readPage } from '@/lib/pagination'
import { validAccountId, validPaymentDate } from '@/lib/transactions'
import { getMeeting, getMeetings } from '@/services/userService'
import type { AuthSession } from '@/types/Auth'
import type { ApiMeeting } from '@/types/meeting'

const sorts = {
    newest: MEMBER_MEETING_SORTS.newest.label,
    oldest: MEMBER_MEETING_SORTS.oldest.label,
    titleAsc: MEMBER_MEETING_SORTS.titleAsc.label,
    titleDesc: MEMBER_MEETING_SORTS.titleDesc.label,
}

function useMeetingTime() {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        const update = () => setNow(Date.now())
        const interval = window.setInterval(update, MEETING_STATUS_REFRESH_MS)
        window.addEventListener('focus', update)
        return () => {
            window.clearInterval(interval)
            window.removeEventListener('focus', update)
        }
    }, [])
    return now
}

function MemberMeetingStatus({ meeting, now }: { meeting: ApiMeeting; now: number }) {
    if (meeting.finalizedAt) return <Badge tone="neutral">Finalized</Badge>
    return Date.parse(meeting.heldAt) > now ? <Badge tone="info">Scheduled</Badge>
        : <Badge tone="info">Awaiting finalization</Badge>
}

export function MemberMeetings({ session }: { session: AuthSession }) {
    const { basePath } = useProduct()
    const now = useMeetingTime()
    const location = useLocation()
    const { params, filter, changePage, clearFilters } = useCooperativeQuery()
    const page = readPage(params.get('page'))
    const search = params.get('q') ?? ''
    const term = search.trim()
    const from = params.get('start') ?? ''
    const to = params.get('end') ?? ''
    const sort = readCooperativeOption(params.get('sort'), sorts, 'newest')
    const fromError = from && !validPaymentDate(from) ? 'Choose a valid start date.' : undefined
    const toError = to && !validPaymentDate(to) ? 'Choose a valid end date.'
        : from && to && !fromError && from > to ? 'The end date must be on or after the start date.' : undefined
    const { accessToken } = session
    const read = useCallback((signal: AbortSignal) => getMeetings(accessToken, { page, search: term, from, to, sort }, signal),
        [accessToken, page, term, from, to, sort])
    const { data, loading, error, retry } = useAccountRead(fromError || toError ? null : read, String(session.user.id))
    const path = `${basePath}/${PAGE_PATHS.meetings}`
    const lastPage = Math.max(data?.totalPages ?? 0, 1)
    const results = useRef<HTMLElement>(null)

    useEffect(() => {
        if (data && document.activeElement === results.current) {
            results.current?.querySelector<HTMLElement>('.pagination-controls')?.focus({ preventScroll: true })
        }
    }, [data])

    function goToPage(next: number) {
        results.current?.focus({ preventScroll: true })
        changePage(next)
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.meetings} description="Find upcoming meetings and revisit past meetings." />
        <CooperativeSections />
        <CooperativeFilters label="Meeting filters" searchLabel="Search meetings" search={search}
            onSearch={value => filter('q', value)} onClear={() => clearFilters()}>
            <FormField label="From meeting date" error={fromError}>{bindings => <DateInput {...bindings}
                type="date" name="start" value={from} onChange={event => filter('start', event.target.value)} />}</FormField>
            <FormField label="To meeting date" error={toError}>{bindings => <DateInput {...bindings}
                type="date" name="end" value={to} onChange={event => filter('end', event.target.value)} />}</FormField>
            <CooperativeFilterSelect label="Sort meetings" name="sort" value={sort} options={sorts} onChange={value => filter('sort', value)} />
        </CooperativeFilters>
        <section ref={results} tabIndex={-1} className="cooperative-results" aria-label="Meeting results" aria-busy={loading || undefined}>
            {loading && <PageLoader />}
            {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
            {data && (page > lastPage ? <Card className="product-card">
                <p role="status">This meeting page is no longer available.</p>
                <div><Button variant="outline" onClick={() => goToPage(lastPage)}>Go to the last available page</Button></div>
            </Card> : <>
                {data.count ? <ul className="cooperative-record-list" role="list">
                    {data.pageData.map(meeting => <li key={meeting.id}><Card className="product-card cooperative-list-item">
                        <div className="card-heading"><h2 className="type-lead">{meeting.title}</h2><MemberMeetingStatus meeting={meeting} now={now} /></div>
                        <time className="type-label" dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time>
                        <div><Link className="standalone-link type-label" to={`${path}/${meeting.id}`} state={{ listSearch: location.search }}>
                            {MEETING_LABELS.view}<span className="sr-only">: {meeting.title}</span><ArrowRight size={16} aria-hidden="true" />
                        </Link></div>
                    </Card></li>)}
                </ul> : <MeetingEmptyState onClear={term || from || to ? () => clearFilters() : undefined} />}
                <CooperativePagination data={data} pageSize={PAGE_SIZES.meetings} label="Meeting pagination" onPageChange={goToPage} />
            </>)}
        </section>
    </div>
}

export function MemberMeetingDetails({ session }: { session: AuthSession }) {
    const { basePath } = useProduct()
    const now = useMeetingTime()
    const { meetingId } = useParams()
    const location = useLocation()
    const id = meetingId && /^[1-9]\d*$/.test(meetingId) ? Number(meetingId) : 0
    const { accessToken } = session
    const read = useCallback((signal: AbortSignal) => getMeeting(accessToken, id, signal), [accessToken, id])
    const validId = validAccountId(id)
    const { data: meeting, loading, error, retry } = useAccountRead(validId ? read : null, String(session.user.id))
    const parent = { pathname: `${basePath}/${PAGE_PATHS.meetings}`, search: location.state?.listSearch ?? '' }

    return <div className="page-stack">
        <PageHeader title={meeting?.title ?? PAGE_LABELS.meetingDetails} description="Meeting schedule and access." />
        <BackLink to={parent}>Back to meetings</BackLink>
        {loading && <PageLoader />}
        {!validId && <Alert tone="info" title="Meeting unavailable">Choose a meeting from the list to view its details.</Alert>}
        {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
        {meeting && <Card className="product-card">
            <div className="card-heading"><h2 className="type-title">{PAGE_LABELS.meetingDetails}</h2><MemberMeetingStatus meeting={meeting} now={now} /></div>
            <dl className="detail-list">
                <div><dt>Scheduled for</dt><dd><time dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time></dd></div>
                {meeting.finalizedAt && <div><dt>Finalized</dt><dd><time dateTime={meeting.finalizedAt}>{formatMeetingTime(meeting.finalizedAt)} WAT</time></dd></div>}
            </dl>
            {!meeting.finalizedAt && meeting.meetingUrl && <div><a className="action-link" href={meeting.meetingUrl} target="_blank" rel="noreferrer">
                <Video aria-hidden="true" />Open Google Meet<span className="sr-only"> in a new tab</span>
            </a></div>}
        </Card>}
    </div>
}
