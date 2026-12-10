import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MEETING_LABELS, MEMBER_MEETING_SORTS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import type { AuthSession } from '@/types/Auth'
import type { AdminMeetingListData, MeetingListData } from '@/types/meeting'
import { Button } from '@/components/shared/Button'
import { FormField } from '@/components/shared/form-field/form-field'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useProduct } from '@/components/shared/product/product-context'
import { Card } from '@/components/shared/ui/card'
import { DateInput } from '@/components/shared/ui/date-input'
import { useAccountRead } from '@/hooks/useAccountRead'
import { readCooperativeOption, useCooperativeQuery } from '@/hooks/useCooperativeQuery'
import { useMeetingTime } from '@/hooks/useMeetingTime'
import { formatMeetingTime } from '@/lib/meetings'
import { readPage } from '@/lib/pagination'
import { validPaymentDate } from '@/lib/transactions'
import { getAdminMeetings } from '@/services/adminService'
import { getMeetings } from '@/services/userService'
import { CooperativeSections } from './CooperativeNavigation'
import { CooperativeFilters, CooperativeFilterSelect } from './CooperativeFilters'
import { CooperativePagination } from './CooperativePagination'
import { MeetingEmptyState } from './MeetingEmptyState'
import { MeetingStatus } from './MeetingStatus'
import { MeetingEditor } from './MeetingEditor'

const sorts = {
    newest: MEMBER_MEETING_SORTS.newest.label,
    oldest: MEMBER_MEETING_SORTS.oldest.label,
    titleAsc: MEMBER_MEETING_SORTS.titleAsc.label,
    titleDesc: MEMBER_MEETING_SORTS.titleDesc.label,
}

export function MeetingsList({ session }: { session: AuthSession }) {
    const { basePath } = useProduct()
    const now = useMeetingTime()
    const location = useLocation()
    const navigate = useNavigate()
    const { params, filter, changePage, clearFilters } = useCooperativeQuery()
    const admin = session.user.role === USER_ROLES.admin
    const page = readPage(params.get('page'))
    const search = params.get('q') ?? ''
    const term = search.trim()
    const from = params.get('start') ?? ''
    const to = params.get('end') ?? ''
    const sort = readCooperativeOption(params.get('sort'), sorts, 'newest')
    const fromError = from && !validPaymentDate(from) ? 'Choose a valid start date.' : undefined
    const toError = to && !validPaymentDate(to) ? 'Choose a valid end date.'
        : from && to && !fromError && from > to ? 'The end date must be on or after the start date.' : undefined
    const read = useCallback((signal: AbortSignal) => {
        const query = { page, search: term, from, to, sort }
        return admin ? getAdminMeetings(session, query, signal)
            : getMeetings(session.accessToken, query, signal)
    }, [admin, session, page, term, from, to, sort])
    const { data, loading, error, retry } = useAccountRead<MeetingListData | AdminMeetingListData>(
        fromError || toError ? null : read, String(session.user.id),
    )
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

    function onScheduled() {
        if (params.size) clearFilters()
        retry()
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.meetings}
            description={admin ? 'Schedule Google Meet sessions and manage cooperative meeting records.' : 'Find upcoming meetings and revisit past meetings.'}
            actions={admin && <MeetingEditor session={session} onSaved={onScheduled} />} />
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
                        <div className="card-heading"><h2 className="type-lead">{meeting.title}</h2><MeetingStatus meeting={meeting} now={now} /></div>
                        <time className="type-label" dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time>
                        {'attendanceCount' in meeting && !!meeting.attendanceCount &&
                            <p className="type-label">{meeting.attendanceCount} attendance {meeting.attendanceCount === 1 ? 'record' : 'records'}</p>}
                        <div className="inline-actions"><Button className="meeting-view-action" onClick={() => void navigate(
                            { pathname: `${path}/${meeting.id}`, search: admin ? location.search : '' },
                            { state: { listSearch: location.search } },
                        )}>{MEETING_LABELS.view}<span className="sr-only">: {meeting.title}</span></Button></div>
                    </Card></li>)}
                </ul> : <MeetingEmptyState onClear={term || from || to ? () => clearFilters() : undefined} />}
                <CooperativePagination data={data} pageSize={PAGE_SIZES.meetings} label="Meeting pagination" onPageChange={goToPage} />
            </>)}
        </section>
    </div>
}
