import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ReceiptText } from 'lucide-react'
import { COMMON_LABELS, DUE_SORTS, PAGE_LABELS, PAYMENT_STATUS_LABELS } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import type { AuthSession } from '@/types/Auth'
import type { MemberDue, MemberDueQuery } from '@/types/obligation'
import { formatPaymentDate, paymentQuery, paymentQueryError } from '@/lib/transactions'
import { useAccountRead } from '@/hooks/useAccountRead'
import { useCooperativeQuery } from '@/hooks/useCooperativeQuery'
import { getMemberDues } from '@/services/userService'
import { Button } from '@/components/shared/Button'
import { CooperativeSections, ObligationTabs } from '@/components/shared/cooperative/CooperativeNavigation'
import { CooperativeFilters, CooperativeFilterSelect } from '@/components/shared/cooperative/CooperativeFilters'
import { CooperativePagination } from '@/components/shared/cooperative/CooperativePagination'
import { DuePaymentEntry } from '@/components/shared/cooperative/DuePaymentEntry'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { FormField } from '@/components/shared/form-field/form-field'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { ReceiptAttachment } from '@/components/shared/receipt/ReceiptAttachment'
import { PaymentStatusBadge } from '@/components/shared/transactions/PaymentStatusBadge'
import { Card } from '@/components/shared/ui/card'
import { DateInput } from '@/components/shared/ui/date-input'
import { Dialog } from '@/components/shared/ui/dialog'

const statusOptions = { '': COMMON_LABELS.allStatuses, ...PAYMENT_STATUS_LABELS }
const sortOptions = Object.fromEntries(Object.entries(DUE_SORTS).map(([key, option]) => [key, option.label]))

export function MemberDues({ session }: { session: AuthSession }) {
    const { params, filter, changePage, clearFilters } = useCooperativeQuery()
    const query = useMemo((): MemberDueQuery => {
        const sort = params.get('sort')
        const { page, search, status, from, to } = paymentQuery(params)
        return { page, search, status, from, to, sort: sort && Object.hasOwn(DUE_SORTS, sort) ? sort as MemberDueQuery['sort'] : 'newest' }
    }, [params])
    const queryError = paymentQueryError(query)
    const { accessToken, user: { id } } = session
    const read = useCallback((signal: AbortSignal) => getMemberDues(accessToken, { id }, query, signal), [accessToken, id, query])
    const { data, loading, error, retry } = useAccountRead(queryError ? null : read, String(id))
    const [selected, setSelected] = useState<MemberDue | null>(null)
    const results = useRef<HTMLElement>(null)
    const lastPage = Math.max(1, data?.totalPages ?? 0)
    const search = query.search.toLowerCase()
    const dues = data?.pageData.flatMap(due => {
        const matches = [due.name, due.description, ...due.payments.flatMap(payment => [payment.note, payment.status])]
            .some(value => value?.toLowerCase().includes(search))
        const payments = query.status ? due.payments.filter(payment => payment.status === query.status) : due.payments
        return matches && (!query.status || payments.length) ? [{ ...due, payments }] : []
    }) ?? []

    useEffect(() => {
        if (data && document.activeElement === results.current) {
            results.current?.querySelector<HTMLElement>('.pagination-controls')?.focus({ preventScroll: true })
        }
    }, [data])

    function goToPage(page: number) {
        results.current?.focus({ preventScroll: true })
        changePage(page)
    }

    function onSaved() {
        if (params.size) clearFilters()
        else retry()
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.obligations} description="View published dues, submit a payment, or check its review status."
            actions={<DuePaymentEntry session={session} onSaved={onSaved} />} />
        <CooperativeSections />
        <ObligationTabs charges={false} />
        <CooperativeFilters label="Dues payment filters" searchLabel="Search dues payments" search={params.get('q') ?? ''}
            onSearch={value => filter('q', value)} onClear={() => clearFilters()}>
            <CooperativeFilterSelect label="Payment status" name="status" value={query.status} options={statusOptions}
                onChange={value => filter('status', value)} />
            <FormField label="Deadline from">{bindings => <DateInput {...bindings} type="date" name="start"
                value={query.from} onChange={event => filter('start', event.target.value)} />}</FormField>
            <FormField label="Deadline to" error={queryError ?? undefined}>{bindings => <DateInput {...bindings} type="date" name="end"
                value={query.to} onChange={event => filter('end', event.target.value)} />}</FormField>
            <CooperativeFilterSelect label="Sort dues payments" name="sort" value={query.sort} options={sortOptions}
                onChange={value => filter('sort', value)} />
        </CooperativeFilters>
        <section ref={results} tabIndex={-1} className="cooperative-results" aria-label="Dues payment results" aria-busy={loading || undefined}>
            {loading && <PageLoader />}
            {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
            {data && (query.page > lastPage ? <Card className="product-card">
                <p role="status">This dues payment page is no longer available.</p>
                <div><Button variant="outline" onClick={() => goToPage(lastPage)}>Go to the last available page</Button></div>
            </Card> : <>
                {dues.length ? <ul className="cooperative-record-list" role="list">
                    {dues.map(due => <li key={due.id}><Card className="product-card cooperative-list-item">
                        <div className="card-heading"><h2 className="type-lead">{due.name}</h2>
                            {due.payments.length === 1 ? <PaymentStatusBadge status={due.payments[0].status} /> :
                                <span className="type-label">{due.payments.length ? `${due.payments.length} payments` : 'No payment submitted'}</span>}
                        </div>
                        {due.dueDate && <p className="type-label">Payment deadline · {formatPaymentDate(due.dueDate)}</p>}
                        <div className="card-heading">
                            <span><span className="type-label">Due amount </span><MinorCurrency value={due.amount} /></span>
                            <Button variant="outline" onClick={() => setSelected(due)}>View details<span className="sr-only"> for {due.name}</span></Button>
                        </div>
                    </Card></li>)}
                </ul> : <Card className="product-card"><div className="empty-state">
                    <ReceiptText aria-hidden="true" />
                    <p role="status">{data.count ? 'No dues payments match on this page.' : query.search || query.status || query.from || query.to
                        ? 'No dues match your filters.' : 'Published dues will appear here.'}</p>
                </div></Card>}
                <CooperativePagination data={data} pageSize={PAGE_SIZES.obligations} label="Dues payment pagination" onPageChange={goToPage} />
            </>)}
        </section>
        <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null) }}
            title={selected?.name ?? 'Dues payment'} description="Due amount and your payment history.">
            {selected && <div className="settings-form">
                <dl className="detail-list">
                    <div><dt>Due amount</dt><dd><MinorCurrency value={selected.amount} /></dd></div>
                    {selected.dueDate && <div><dt>Payment deadline</dt><dd>{formatPaymentDate(selected.dueDate)}</dd></div>}
                </dl>
                {selected.description && <p className="cooperative-description">{selected.description}</p>}
                {!selected.payments.length ? <p>No payment submitted for this due.</p> : <ul className="cooperative-record-list" aria-label="Your payments" role="list">
                    {selected.payments.map(payment => <li key={payment.id}><Card className="product-card cooperative-list-item">
                        <div className="card-heading">
                            <h3 className="type-lead">{formatPaymentDate(payment.period, true)}</h3>
                            <PaymentStatusBadge status={payment.status} />
                        </div>
                        <dl className="detail-list">
                            <div><dt>Payment amount</dt><dd><MinorCurrency value={payment.amount} currency={payment.currency} /></dd></div>
                            <div><dt>Payment date</dt><dd>{formatPaymentDate(payment.depositedAt)}</dd></div>
                            {payment.note && <div><dt>Note</dt><dd>{payment.note}</dd></div>}
                            <div><dt>Receipt</dt><dd><ReceiptAttachment url={payment.attachmentUrl} /></dd></div>
                        </dl>
                    </Card></li>)}
                </ul>}
            </div>}
        </Dialog>
    </div>
}
