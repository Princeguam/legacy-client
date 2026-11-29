import { Link } from 'react-router-dom'
import { useCallback, useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { DASHBOARD_LABELS, ACCOUNT_VIEWS, PAGE_LABELS, PAGE_PATHS, USER_ROLES } from '@/constants/strings'
import { REPORTING_YEARS } from '@/constants/values'
import type { DashboardRange } from '@/types/dashboard'
import type { AccountView } from '@/types/workspace'
import { Card } from '@/components/shared/ui/card'
import { Progress } from '@/components/shared/ui/progress'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { MetricCard } from '@/components/shared/metric-card/metric-card'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { AccountViewSelect } from '@/components/shared/product/AccountViewSelect'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { TransactionList } from '@/components/shared/product/TransactionList'
import { ContributionChart } from '@/components/shared/dashboard/ContributionChart'
import { AdminRecentMeetingsCard } from '@/components/shared/dashboard/AdminRecentMeetingsCard'
import { YearlyTotalCard } from '@/components/shared/dashboard/YearlyTotalCard'
import { useProduct } from '@/components/shared/product/product-context'
import { useAuth } from '@/context/useAuth'
import { isValidSession } from '@/services/authService'
import { getDashboardGraph, getDashboardStats, getTransactions as getMemberTransactions } from '@/services/userService'
import { getDashboardGraph as getAdminDashboardGraph, getDashboardStats as getAdminDashboardStats, getTransactions as getAdminTransactions } from '@/services/adminService'
import { useAccountRead } from '@/hooks/useAccountRead'
import { paymentQuery } from '@/lib/transactions'
import '@/components/shared/dashboard/dashboard.css'

const currentYear = new Date().getUTCFullYear()
const recentPayments = paymentQuery(new URLSearchParams())

export function Dashboard() {
    const { basePath, role, user, preview } = useProduct()
    const { session } = useAuth()
    const admin = role === USER_ROLES.admin
    const [view, setView] = useState<AccountView>(admin ? ACCOUNT_VIEWS.system : ACCOUNT_VIEWS.personal)
    const system = admin && view === ACCOUNT_VIEWS.system
    const [year, setYear] = useState(currentYear)
    const [range, setRange] = useState<DashboardRange>(12)
    const account = !preview && isValidSession(session) && session.user.role === role ? session : null
    const accessToken = account?.accessToken ?? ''
    const accountId = account?.user.id ?? ''
    const accountKey = String(accountId)

    const readBalance = useCallback((signal: AbortSignal) => system && account
        ? getAdminDashboardStats(account, undefined, signal)
        : getDashboardStats(accessToken, undefined, signal), [account, accessToken, system])
    const readStats = useCallback((signal: AbortSignal) => system && account
        ? getAdminDashboardStats(account, year, signal)
        : getDashboardStats(accessToken, year, signal), [account, accessToken, system, year])
    const readGraph = useCallback((signal: AbortSignal) => system && account
        ? getAdminDashboardGraph(account, year, range, signal)
        : getDashboardGraph(accessToken, year, range, signal), [account, accessToken, system, year, range])
    const readRecent = useCallback((signal: AbortSignal) => system && account
        ? getAdminTransactions(account, recentPayments, signal)
        : getMemberTransactions(accessToken, { id: accountId }, recentPayments, signal), [account, accessToken, accountId, system])
    const balance = useAccountRead(account ? readBalance : null, accountKey, DASHBOARD_LABELS.unavailable)
    const stats = useAccountRead(account ? readStats : null, accountKey, DASHBOARD_LABELS.unavailable)
    const graph = useAccountRead(account ? readGraph : null, accountKey, DASHBOARD_LABELS.unavailable)
    const recent = useAccountRead(account ? readRecent : null, accountKey, DASHBOARD_LABELS.unavailable)

    const transactionsPath = `${basePath}/${PAGE_PATHS.transactions}${admin && !system ? `?view=${ACCOUNT_VIEWS.personal}` : ''}`
    const greeting = `Welcome back${user?.firstName ? `, ${user.firstName}` : ''}.`
    const balanceAmount = balance.data?.total
    const confirmed = stats.data?.confirmed
    const target = stats.data?.target
    const targetKobo = BigInt(target ?? '0')
    const confirmedKobo = BigInt(confirmed ?? '0')
    const progress = confirmed === undefined || targetKobo === 0n ? null
        : confirmedKobo >= targetKobo ? 100 : Number(confirmedKobo * 100n / targetKobo)
    const remaining = stats.data?.remaining
    const remainingAmount = remaining?.startsWith('-') ? '0' : remaining
    const yearlyAmount = confirmed ?? graph.data?.yearTotal

    return <div className="page-stack dashboard-page">
        <PageHeader title={system ? 'Cooperative overview' : greeting}
            description={system ? 'Track payments and annual contributions across the cooperative.' : 'A clear view of your contributions and the future you’re building.'}
            actions={admin ? <AccountViewSelect label={DASHBOARD_LABELS.view} name="dashboardView" value={view} onChange={setView} />
                : <Link className="action-link" to={`${basePath}/${PAGE_PATHS.addTransaction}`}><Plus aria-hidden="true" />{PAGE_LABELS.addTransaction}</Link>} />
        <div className="dashboard-balance-grid">
            <Card className="product-card wealth-card" aria-busy={balance.loading || undefined}>
                <h2 className="type-label">{system ? 'Total payments received' : 'Your total balance'}</h2>
                <div className="goal-summary">
                    {balanceAmount != null ? <MinorCurrency className="wealth-value" value={balanceAmount} />
                        : !balance.loading && !balance.error && <p className="type-label">Total balance unavailable.</p>}
                    <p className="type-label">Confirmed contributions across all years</p>
                </div>
                {balance.loading && <p className="type-label" role="status">Loading your balance…</p>}
                {balance.error && <><p role="alert">{balance.error}</p><RequestRecovery onRetry={balance.retry} /></>}
                {remainingAmount && <p className="type-label"><MinorCurrency value={remainingAmount} /> remaining toward {system ? 'the cooperative’s' : 'your'} {year} commitment.</p>}
            </Card>
            <Card className="product-card card-watermark" aria-busy={stats.loading || undefined}>
                <h2 className="type-title">{system ? 'Annual commitment' : 'Your annual commitment'}</h2>
                {confirmed && <div className="goal-summary">
                    <MinorCurrency value={confirmed} />
                    <p className="type-label">{target
                        ? <>Contributed toward {system ? 'the' : 'your'} {year} target of <MinorCurrency value={target} />.</>
                        : <>Confirmed contributions in {year}. Annual target unavailable.</>}</p>
                </div>}
                {progress !== null && <Progress label={`${year} contribution progress`} value={progress} />}
                {preview && <p className="type-label">Sign in to see annual contributions.</p>}
                {stats.loading && <p className="type-label" role="status">Loading annual contributions…</p>}
                {stats.error && <><p role="alert">{stats.error}</p><RequestRecovery onRetry={stats.retry} /></>}
                <Link to={transactionsPath} className="standalone-link type-label">View contribution history<ArrowRight size={16} aria-hidden="true" /></Link>
            </Card>
        </div>
        <div className="metrics-grid">
            <YearlyTotalCard label={system ? DASHBOARD_LABELS.totalReceived : DASHBOARD_LABELS.totalInvested} amount={yearlyAmount ?? null} year={year}
                years={REPORTING_YEARS} onYearChange={setYear}
                loading={yearlyAmount === undefined && (stats.loading || graph.loading)}
                description="Confirmed contributions for the selected year." />
            <MetricCard label="Remaining annual contribution" value={remainingAmount ?? null} loading={stats.loading} period={`${year} annual commitment`} />
            <MetricCard label={system ? 'Pending contributions' : 'Pending contribution'} value={stats.data?.pending ?? null} loading={stats.loading} period={`${year} · pending payments`} />
        </div>
        <ContributionChart year={year} history={graph.data?.history ?? []} range={range} onRangeChange={setRange}
            monthlyLabel={system ? 'Received' : 'Contributed'} loading={graph.loading} error={graph.error} onRetry={graph.retry} />
        <div className={system && account ? 'dashboard-columns' : undefined}>
            <Card className="product-card">
                <div className="card-heading">
                    <h2 className="type-title">{system ? 'Cooperative activity' : 'Recent transactions'}</h2>
                    <Link to={transactionsPath} className="standalone-link type-label">View all<ArrowRight size={16} aria-hidden="true" /></Link>
                </div>
                {recent.loading && <PageLoader />}
                {recent.error && <><p role="alert">{recent.error}</p><RequestRecovery onRetry={recent.retry} /></>}
                {recent.data && <TransactionList rows={recent.data.pageData.slice(0, 4)} admin={system} />}
                {preview && <p>Sign in to see recent transactions.</p>}
            </Card>
            {system && account && <AdminRecentMeetingsCard session={account} />}
        </div>
    </div>
}
