import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ClipboardList, SearchX } from 'lucide-react'
import { COMMON_LABELS, MEETING_ATTENDANCE_FILTERS, MEETING_LABELS, MEMBER_MEETING_SORTS } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import type { AuthSession } from '@/types/Auth'
import type { MeetingAttendanceQuery } from '@/types/meeting'
import { useAccountRead } from '@/hooks/useAccountRead'
import { readCooperativeOption } from '@/hooks/useCooperativeQuery'
import { formatMeetingTime } from '@/lib/meetings'
import { getMeetingAttendance } from '@/services/adminService'
import { Button } from '@/components/shared/Button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shared/Table'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { Badge } from '@/components/shared/ui/badge'
import { Card } from '@/components/shared/ui/card'
import { CooperativeFilters, CooperativeFilterSelect } from './CooperativeFilters'
import { CooperativePagination } from './CooperativePagination'

const sorts = { newest: MEMBER_MEETING_SORTS.newest.label, oldest: MEMBER_MEETING_SORTS.oldest.label }
const initialQuery: MeetingAttendanceQuery = { page: 1, search: '', status: '', sort: 'newest' }

export function MeetingAttendanceRecords({ session, meetingId, refresh, actions }: {
    session: AuthSession
    meetingId: number
    refresh: number
    actions?: ReactNode
}) {
    const [query, setQuery] = useState(initialQuery)
    const read = useCallback((signal: AbortSignal) => getMeetingAttendance(session, meetingId, query, signal), [session, meetingId, query])
    const { data, loading, error, retry } = useAccountRead(read, `${session.user.id}:${refresh}`)
    const results = useRef<HTMLElement>(null)
    const lastPage = Math.max(1, data?.totalPages ?? 0)
    const filtered = Boolean(query.status || query.search.trim())

    useEffect(() => {
        if (data && document.activeElement === results.current) {
            results.current?.querySelector<HTMLElement>('.pagination-controls')?.focus({ preventScroll: true })
        }
    }, [data])

    function goToPage(page: number) {
        results.current?.focus({ preventScroll: true })
        setQuery(current => ({ ...current, page }))
    }

    return <section className="page-stack" aria-labelledby="meeting-attendance-heading">
        <div className="card-heading">
            <h2 id="meeting-attendance-heading" className="type-title">{MEETING_LABELS.attendance}</h2>
            {actions}
        </div>
        <CooperativeFilters label="Attendance filters" searchLabel="Search attendance" search={query.search}
            onSearch={search => setQuery(current => ({ ...current, search, page: 1 }))} onClear={() => setQuery(initialQuery)}>
            <CooperativeFilterSelect label="Attendance status" name="attendanceStatus" value={query.status}
                options={MEETING_ATTENDANCE_FILTERS} onChange={value => {
                    const status = readCooperativeOption(value, MEETING_ATTENDANCE_FILTERS, '')
                    setQuery(current => ({ ...current, status, page: 1 }))
                }} />
            <CooperativeFilterSelect label="Sort attendance" name="attendanceSort" value={query.sort} options={sorts}
                onChange={value => {
                    const sort = readCooperativeOption(value, sorts, 'newest')
                    setQuery(current => ({ ...current, sort, page: 1 }))
                }} />
        </CooperativeFilters>
        <Card ref={results} tabIndex={-1} className="product-card" aria-label="Attendance results" aria-busy={loading || undefined}>
            {loading && <PageLoader />}
            {error && <><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></>}
            {data && (query.page > lastPage ? <>
                <p role="status">This attendance page is no longer available.</p>
                <div><Button variant="outline" onClick={() => goToPage(lastPage)}>Go to the last available page</Button></div>
            </> : data.count ? <>
                <div className="table-region" role="region" aria-label="Meeting attendance table" tabIndex={0}>
                    <Table>
                        <TableHeader><TableRow>
                            <TableHead>Member</TableHead><TableHead>{COMMON_LABELS.status}</TableHead>
                            <TableHead>Joined at</TableHead><TableHead className="numeric">Join count</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>{data.pageData.map(record => <TableRow key={record.id}>
                            <TableCell>{record.memberName}</TableCell>
                            <TableCell><Badge tone={record.status === 'Present' ? 'success' : record.status === 'Absent' ? 'warning' : 'neutral'}>{record.status}</Badge></TableCell>
                            <TableCell>{record.joinedAt ? <time dateTime={record.joinedAt}>{formatMeetingTime(record.joinedAt)} WAT</time> : COMMON_LABELS.notProvided}</TableCell>
                            <TableCell className="numeric">{record.joinCount}</TableCell>
                        </TableRow>)}</TableBody>
                    </Table>
                </div>
                <CooperativePagination data={data} pageSize={PAGE_SIZES.meetings} label="Attendance pagination" onPageChange={goToPage} />
            </> : <div className="empty-state">
                {filtered ? <SearchX aria-hidden="true" /> : <ClipboardList aria-hidden="true" />}
                <div className="meeting-empty-copy" role="status">
                    <h3 className="type-title">{filtered ? 'No matching attendance records' : 'No attendance recorded yet'}</h3>
                    <p>{filtered ? 'Try a different search or clear the attendance filters.'
                        : 'Recorded attendance includes each member’s status and any join activity.'}</p>
                </div>
                {filtered && <Button variant="outline" onClick={() => setQuery(initialQuery)}>{COMMON_LABELS.clearFilters}</Button>}
            </div>)}
        </Card>
    </section>
}
