import { ReceiptText } from 'lucide-react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { COOPERATIVE_PAYMENT_VIEWS, DUE_LABELS, PAGE_LABELS, PAGE_PATHS, PAYMENT_TYPE, USER_ROLES } from '@/constants/strings'
import { validAccountId } from '@/lib/transactions'
import { BackLink, CooperativeSections, ObligationTabs } from '@/components/shared/cooperative/CooperativeNavigation'
import { ObligationPaymentTotals } from '@/components/shared/cooperative/ObligationPaymentTotals'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { useProduct } from '@/components/shared/product/product-context'
import { Card } from '@/components/shared/ui/card'
import { useAuth } from '@/context/useAuth'
import { isValidSession } from '@/services/authService'
import { MemberDues } from './MemberDues'
import { AdminDues } from '@/pages/admin/AdminDues'
import { AdminDueDetails } from '@/pages/admin/AdminDueDetails'

export function Obligations() {
    const { preview, role } = useProduct()
    const { session } = useAuth()
    const [params] = useSearchParams()
    const account = !preview && isValidSession(session) && session.user.role === role ? session : null
    const admin = role === USER_ROLES.admin
    const charges = params.get('view') === 'charges'

    if (account && !charges) {
        const key = `${account.user.id}:${account.accessToken}`
        return admin ? <AdminDues key={key} session={account} /> : <MemberDues key={key} session={account} />
    }

    return <div className="page-stack">
        <PageHeader title={PAGE_LABELS.obligations} />
        <CooperativeSections />
        <ObligationTabs charges={charges} />
        {charges && admin && account && <ObligationPaymentTotals session={account} type={PAYMENT_TYPE.finePayment} />}
        <Card className="product-card">
            <div className="empty-state">
                <ReceiptText aria-hidden="true" />
                <div>
                    <h2 className="type-title">{charges ? COOPERATIVE_PAYMENT_VIEWS.charge : DUE_LABELS.published}</h2>
                    <p>{charges ? 'Charge records are being prepared.' : 'Sign in to view published dues.'}</p>
                </div>
            </div>
        </Card>
    </div>
}

export function ObligationDetails() {
    const { basePath, role, preview } = useProduct()
    const { session } = useAuth()
    const { obligationId } = useParams()
    const { search, state } = useLocation()
    const dueId = obligationId && /^[0-9]+$/.test(obligationId) ? Number(obligationId) : NaN
    if (!preview && role === USER_ROLES.admin && validAccountId(dueId) &&
        isValidSession(session) && session.user.role === USER_ROLES.admin) {
        return <AdminDueDetails key={`${session.user.id}:${session.accessToken}:${dueId}`} dueId={dueId} session={session} />
    }

    const parent = { pathname: `${basePath}/${PAGE_PATHS.obligations}`, search: state?.listSearch ?? search }
    return <div className="page-stack">
        <PageHeader title="Payment item unavailable" />
        <BackLink to={parent}>Back to dues & charges</BackLink>
    </div>
}
