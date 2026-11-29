import { useCallback } from 'react'
import { COMMON_LABELS, OBLIGATION_TOTAL_LABELS } from '@/constants/strings'
import { useAccountRead } from '@/hooks/useAccountRead'
import { getObligationPaymentTotals } from '@/services/adminService'
import type { AuthSession } from '@/types/Auth'
import type { ObligationPaymentType } from '@/types/obligation'
import { MetricCard } from '@/components/shared/metric-card/metric-card'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { Card } from '@/components/shared/ui/card'

export function ObligationPaymentTotals({ session, type }: { session: AuthSession; type: ObligationPaymentType }) {
    const read = useCallback((signal: AbortSignal) => getObligationPaymentTotals(session, type, signal), [session, type])
    const { data, loading, error, retry } = useAccountRead(read, String(session.user.id))
    const labels = OBLIGATION_TOTAL_LABELS[type]

    return <section className="cooperative-results" aria-label={labels.title} aria-busy={loading || undefined}>
        <div className="cooperative-payment-totals">
            <MetricCard label={labels.confirmed} value={data?.confirmed ?? null} period={COMMON_LABELS.allYears} loading={loading} />
            <MetricCard label={labels.pending} value={data?.pending ?? null} period={COMMON_LABELS.allYears} loading={loading} />
        </div>
        {error && <Card className="product-card"><p role="alert">{error}</p><RequestRecovery onRetry={retry} /></Card>}
    </section>
}
