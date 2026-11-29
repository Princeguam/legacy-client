import { notify } from '@/lib/notify'
import { useMemo } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { ACCOUNT_VIEWS, COMMON_LABELS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { REPORTING_YEARS } from '@/constants/values'
import type { TransactionStats } from '@/types/transaction'
import type { AccountView } from '@/types/workspace'
import { useAuth } from '@/context/useAuth'
import { useAccountRead } from '@/hooks/useAccountRead'
import { isValidSession } from '@/services/authService'
import { getTransactionStats } from '@/services/userService'
import { getTransactionStats as getAdminTransactionStats } from '@/services/adminService'
import { useProduct } from '@/components/shared/product/product-context'
import { Card } from '@/components/shared/ui/card'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { MetricCard } from '@/components/shared/metric-card/metric-card'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { AccountViewSelect } from '@/components/shared/product/AccountViewSelect'
import { Alert } from '@/components/shared/ui/alert'
import { TransactionDraftList } from '@/components/shared/product/TransactionDraftList'
import { paymentQuery, paymentQueryError } from '@/lib/transactions'
import { TransactionHistory } from '@/components/shared/transactions/TransactionHistory'
import { TransactionFilters } from '@/components/shared/transactions/TransactionFilters'
import './Transactions.css'

const currentReportingYear = String(REPORTING_YEARS.at(-1) ?? '')

function TransactionSummary({ period, data, loading, error, retry }: {
  period?: string
  data?: TransactionStats
  loading: boolean
  error?: string
  retry: () => void
}) {
  const scope = period || COMMON_LABELS.allYears
  return <section className="transaction-summary" aria-label="Annual contribution overview" aria-busy={loading || undefined}>
    <div className="metrics-grid transaction-summary-grid" data-period={period || undefined}>
      <MetricCard label={COMMON_LABELS.confirmedContributions} value={data?.confirmed ?? null} period={scope} loading={loading} />
      {period && <MetricCard label={COMMON_LABELS.remainingForYear} value={data?.remaining ?? null} period={period} loading={loading} />}
      <MetricCard label={COMMON_LABELS.pendingContributions} value={data?.pending ?? null} period={scope} loading={loading} />
    </div>
    <Card className="product-card transaction-commitment">
      <div>
        <h2 className="type-title">Annual commitment</h2>
        <p className="type-label">Annual target: {data?.target != null
          ? <MinorCurrency value={data.target} /> : loading ? 'Loading…' : 'Unavailable'}</p>
      </div>
      {error && <div className="settings-form"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></div>}
    </Card>
  </section>
}

export function Transactions() {
  const { role, preview, basePath } = useProduct()
  const { session } = useAuth()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const admin = role === USER_ROLES.admin
  const system = admin && params.get('view') !== ACCOUNT_VIEWS.personal
  const view = system ? ACCOUNT_VIEWS.system : ACCOUNT_VIEWS.personal
  const query = useMemo(() => {
    const filters = paymentQuery(params)
    if (!admin && !params.has('period')) filters.period = currentReportingYear
    return filters
  }, [admin, params])
  const account = !preview && isValidSession(session) && session.user.role === role ? session : null
  const { period } = query
  const readSummary = useMemo(() => {
    if (!account) return null
    return (signal: AbortSignal) => system
      ? getAdminTransactionStats(account, period, signal)
      : getTransactionStats(account.accessToken, period, signal)
  }, [account, period, system])
  const summary = useAccountRead(readSummary, String(account?.user.id ?? ''))
  const queryError = paymentQueryError(query)

  function reviewCompleted(message: string) {
    notify.success(message)
    summary.retry()
  }

  function changeView(next: AccountView) {
    if (next !== view) setParams(next === ACCOUNT_VIEWS.personal ? { view: next } : {})
  }
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value || (!admin && key === 'period')) next.set(key, value); else next.delete(key)
    next.delete('page')
    setParams(next, { replace: true })
  }
  function changePage(page: number) { const next = new URLSearchParams(params); next.set('page', String(page)); setParams(next) }
  return <div className="page-stack transactions-page">
    <PageHeader title={PAGE_LABELS.transactions}
      description={admin && !system ? 'View payments recorded for your account.' : 'Review recorded payments and their status.'}
      actions={<>
        {admin && <div className="transaction-view"><AccountViewSelect label="Transaction view" name="transactionView" value={view} onChange={changeView} /></div>}
        {(!admin || system) && <Link className="action-link" to={`${basePath}/${PAGE_PATHS.addTransaction}`}><Plus aria-hidden="true" />{preview && !admin ? 'Add transaction draft' : PAGE_LABELS.addTransaction}</Link>}
      </>} />
    {location.state?.draftSaved && <p role="status" className="type-label">Transaction draft saved locally. It has not been submitted.</p>}
    <TransactionSummary period={period} {...summary} />
    <TransactionFilters query={query} queryError={queryError} searchValue={params.get('q') ?? ''} filter={filter} onClear={() => setParams(admin && !system ? { view } : {})} />
    {queryError ? <Alert tone="danger" title="Check the date range" role="alert">{queryError}</Alert> : <TransactionHistory key={`${preview ? 'preview' : session?.accessToken}:${session?.user.id}:${view}:${basePath}:${JSON.stringify(query)}`} session={preview ? null : session} preview={preview} scope={{ kind: view }} query={query} onPageChange={changePage} onNotice={reviewCompleted} />}
    {preview && role === USER_ROLES.user && <TransactionDraftList />}
  </div>
}
