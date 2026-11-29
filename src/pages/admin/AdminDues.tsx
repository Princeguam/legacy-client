import { useCallback, useEffect, useMemo, useRef } from 'react'
import { ReceiptText } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { COMMON_LABELS, DUE_LABELS, DUE_SORTS, PAGE_LABELS, PAGE_PATHS, PAYMENT_TYPE } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { useAccountRead } from '@/hooks/useAccountRead'
import { useCooperativeQuery } from '@/hooks/useCooperativeQuery'
import { readPage } from '@/lib/pagination'
import { formatPaymentDate } from '@/lib/transactions'
import { getAdminDues } from '@/services/adminService'
import type { AuthSession } from '@/types/Auth'
import type { AdminDueQuery } from '@/types/obligation'
import { Button } from '@/components/shared/Button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shared/Table'
import { CooperativeSections, ObligationTabs } from '@/components/shared/cooperative/CooperativeNavigation'
import { CooperativeFilters, CooperativeFilterSelect } from '@/components/shared/cooperative/CooperativeFilters'
import { CooperativePagination } from '@/components/shared/cooperative/CooperativePagination'
import { CreateDue } from '@/components/shared/cooperative/CreateDue'
import { ObligationPaymentTotals } from '@/components/shared/cooperative/ObligationPaymentTotals'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useProduct } from '@/components/shared/product/product-context'
import { Badge } from '@/components/shared/ui/badge'
import { Card } from '@/components/shared/ui/card'

const activityLabels = { true: DUE_LABELS.active, false: DUE_LABELS.inactive }
const sortOptions = Object.fromEntries(Object.entries(DUE_SORTS).map(([key, option]) => [key, option.label]))

export function AdminDues({ session }: { session: AuthSession }) {
    const { basePath } = useProduct()
    const { search } = useLocation()
    const { params, filter, changePage, clearFilters } = useCooperativeQuery()
    const query = useMemo((): AdminDueQuery => {
        const sort = params.get('sort')
        return {
            page: readPage(params.get('page')),
            search: params.get('q')?.trim() ?? '',
            sort: sort && Object.hasOwn(DUE_SORTS, sort) ? sort as AdminDueQuery['sort'] : 'newest',
            isActive: params.get('active') !== 'false',
        }
    }, [params])
    const read = useCallback((signal: AbortSignal) => getAdminDues(session, query, signal), [session, query])
    const { data, loading, error, retry } = useAccountRead(read, String(session.user.id))
    const results = useRef<HTMLElement>(null)
    const lastPage = Math.max(1, data?.totalPages ?? 0)
    const isActive = query.isActive ? 'true' : 'false'

    useEffect(() => {
        if (data && document.activeElement === results.current) {
            results.current?.querySelector<HTMLElement>('.pagination-controls')?.focus({ preventScroll: true })
        }
    }, [data])

    function goToPage(page: number) {
        results.current?.focus({ preventScroll: true })
        changePage(page)
    }

    function onCreated() {
        if (params.size) clearFilters()
        else retry()
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.obligations} description="Publish dues for members and view existing dues."
            actions={<CreateDue session={session} onCreated={onCreated} />} />
        <CooperativeSections />
        <ObligationTabs charges={false} />
        <ObligationPaymentTotals session={session} type={PAYMENT_TYPE.dues} />
        <CooperativeFilters label="Due filters" searchLabel="Search dues" search={params.get('q') ?? ''}
            onSearch={value => filter('q', value)} onClear={() => clearFilters()}>
            <CooperativeFilterSelect label={COMMON_LABELS.status} name="active" value={isActive} options={activityLabels}
                onChange={value => filter('active', value === 'false' ? value : '')} />
            <CooperativeFilterSelect label="Sort dues" name="sort" value={query.sort} options={sortOptions}
                onChange={value => filter('sort', value)} />
        </CooperativeFilters>
        <section ref={results} tabIndex={-1} aria-label="Due results" aria-busy={loading || undefined}>
            <Card className="product-card">
                <h2 className="type-title">{DUE_LABELS.published}</h2>
                {loading && <PageLoader />}
                {error && <><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></>}
                {data && (query.page > lastPage ? <>
                    <p role="status">This dues page is no longer available.</p>
                    <div><Button variant="outline" onClick={() => goToPage(lastPage)}>Go to the last available page</Button></div>
                </> : <>
                    {data.count ? <div className="table-region" role="region" aria-label="Published dues table" tabIndex={0}>
                        <Table>
                            <TableHeader><TableRow>
                                <TableHead>{DUE_LABELS.name}</TableHead>
                                <TableHead className="numeric">{DUE_LABELS.amountPerMember}</TableHead>
                                <TableHead>{DUE_LABELS.deadline}</TableHead>
                                <TableHead>{COMMON_LABELS.status}</TableHead>
                                <TableHead>{COMMON_LABELS.details}</TableHead>
                            </TableRow></TableHeader>
                            <TableBody>{data.pageData.map(due => <TableRow key={due.id}>
                                <TableCell>{due.name}</TableCell>
                                <TableCell className="numeric"><MinorCurrency value={due.amount} /></TableCell>
                                <TableCell>{due.dueDate ? formatPaymentDate(due.dueDate) : DUE_LABELS.noDeadline}</TableCell>
                                <TableCell><Badge tone={due.isActive ? 'success' : 'neutral'}>{due.isActive ? activityLabels.true : activityLabels.false}</Badge></TableCell>
                                <TableCell><Link className="action-link" to={{ pathname: `${basePath}/${PAGE_PATHS.obligations}/${due.id}`, search }}>{COMMON_LABELS.view}<span className="sr-only"> {due.name}</span></Link></TableCell>
                            </TableRow>)}</TableBody>
                        </Table>
                    </div> : <div className="empty-state">
                        <ReceiptText aria-hidden="true" />
                        <p role="status">{query.search ? 'No dues match your search.' : query.isActive ? 'No active dues yet.' : 'No inactive dues.'}</p>
                    </div>}
                    <CooperativePagination data={data} pageSize={PAGE_SIZES.obligations} label="Published dues pagination" onPageChange={goToPage} />
                </>)}
            </Card>
        </section>
    </div>
}
