import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { COMMON_LABELS, DUE_LABELS, PAGE_LABELS, PAGE_PATHS, PAYMENT_STATUS_LABELS } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { useAccountRead } from '@/hooks/useAccountRead'
import { notify } from '@/lib/notify'
import { formatPaymentDate } from '@/lib/transactions'
import { getAdminDue, getAdminDuePayments } from '@/services/adminService'
import type { AuthSession } from '@/types/Auth'
import type { ApiTransaction, PaymentStatus } from '@/types/transaction'
import { Button } from '@/components/shared/Button'
import { BackLink, CooperativeSections } from '@/components/shared/cooperative/CooperativeNavigation'
import { CooperativeFilterSelect } from '@/components/shared/cooperative/CooperativeFilters'
import { CooperativePagination } from '@/components/shared/cooperative/CooperativePagination'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { useProduct } from '@/components/shared/product/product-context'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { TransactionList } from '@/components/shared/product/TransactionList'
import { TransactionDetails } from '@/components/shared/transactions/TransactionDetails'
import { Card } from '@/components/shared/ui/card'

const paymentStatusOptions = { '': COMMON_LABELS.allStatuses, ...PAYMENT_STATUS_LABELS }

export function AdminDueDetails({ dueId, session }: { dueId: number; session: AuthSession }) {
    const { basePath } = useProduct()
    const { search } = useLocation()
    const read = useCallback((signal: AbortSignal) => getAdminDue(session, dueId, signal), [session, dueId])
    const { data: due, loading, error, retry } = useAccountRead(read, String(session.user.id))

    return <div className="page-stack">
        <PageHeader title={due?.name ?? PAGE_LABELS.obligationDetails} description="View the due and review member payments." />
        <CooperativeSections />
        <BackLink to={{ pathname: `${basePath}/${PAGE_PATHS.obligations}`, search }}>Back to dues & charges</BackLink>
        {loading && <PageLoader />}
        {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
        {due && <>
            <Card className="product-card">
                <h2 className="type-title">{PAGE_LABELS.obligationDetails}</h2>
                <dl className="detail-list">
                    <div><dt>{DUE_LABELS.amountPerMember}</dt><dd><MinorCurrency value={due.amount} /></dd></div>
                    <div><dt>{DUE_LABELS.deadline}</dt><dd>{due.dueDate ? formatPaymentDate(due.dueDate) : DUE_LABELS.noDeadline}</dd></div>
                    <div><dt>{COMMON_LABELS.status}</dt><dd>{due.isActive ? DUE_LABELS.active : DUE_LABELS.inactive}</dd></div>
                </dl>
                {due.description && <p className="cooperative-description">{due.description}</p>}
            </Card>
            <DuePaymentRecords key={due.id} dueId={due.id} session={session} />
        </>}
    </div>
}

function DuePaymentRecords({ dueId, session }: {
    dueId: number
    session: AuthSession
}) {
    const [page, setPage] = useState(1)
    const [status, setStatus] = useState<PaymentStatus | ''>('')
    const read = useCallback((signal: AbortSignal) => getAdminDuePayments(session, dueId, { page, status }, signal), [session, dueId, page, status])
    const { data, loading, error, retry } = useAccountRead(read, String(session.user.id))
    const [selected, setSelected] = useState<{ payment: ApiTransaction; open: boolean; attempt: number } | null>(null)
    const results = useRef<HTMLElement>(null)
    const heading = useRef<HTMLHeadingElement>(null)
    const headingId = useId()
    const pageChangePending = useRef(false)
    const lastPage = Math.max(1, data?.totalPages ?? 0)

    useEffect(() => {
        if (!data || !pageChangePending.current) return
        pageChangePending.current = false
        if (document.activeElement === heading.current) {
            results.current?.querySelector<HTMLElement>('.pagination-controls')?.focus({ preventScroll: true })
        }
    }, [data])

    function goToPage(next: number) {
        pageChangePending.current = true
        heading.current?.focus({ preventScroll: true })
        setPage(next)
    }

    function reviewCompleted(message: string) {
        retry()
        notify.success(message)
        requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
    }

    return <Card ref={results} className="product-card cooperative-results" aria-labelledby={headingId} aria-busy={loading || undefined}>
        <h2 id={headingId} ref={heading} tabIndex={-1} className="type-title">Member payments</h2>
        <CooperativeFilterSelect label="Payment status" name="reviewStatus" value={status} options={paymentStatusOptions}
            onChange={value => {
                setStatus(Object.hasOwn(PAYMENT_STATUS_LABELS, value) ? value as PaymentStatus : '')
                setPage(1)
            }} />
        {loading && <PageLoader />}
        {error && <><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></>}
        {data && (page > lastPage ? <>
            <p role="status">This payment page is no longer available.</p>
            <div><Button variant="outline" onClick={() => goToPage(lastPage)}>Go to the last available page</Button></div>
        </> : data.count ? <>
            <TransactionList rows={data.pageData} admin onSelect={payment =>
                setSelected(previous => ({ payment, open: true, attempt: (previous?.attempt ?? 0) + 1 }))} />
            <CooperativePagination data={data} pageSize={PAGE_SIZES.transactions} label="Due payment pagination" onPageChange={goToPage} />
        </> : <p role="status">{status ? 'No payments match this status.' : 'No payments have been submitted for this due.'}</p>)}
        {selected && <TransactionDetails key={selected.attempt} id={selected.payment.id}
            session={session} scope={{ kind: 'due', dueId }} expectedPayment={selected.payment} open={selected.open}
            onOpenChange={open => setSelected(current => current && { ...current, open })}
            onReviewed={reviewCompleted} />}
    </Card>
}
