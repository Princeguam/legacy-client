import { DASHBOARD_LABELS } from '@/constants/strings'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { Skeleton } from '@/components/shared/ui/skeleton'
import { FormField } from '@/components/shared/form-field/form-field'
import { Card } from '@/components/shared/ui/card'
import { NativeSelect } from '@/components/shared/ui/native-select'

export function YearlyTotalCard({ label, amount, year, years, onYearChange, description, loading = false }: {
    label: string
    amount: string | null
    year: number
    years: number[]
    onYearChange: (year: number) => void
    description: string
    loading?: boolean
}) {
    return (
        <Card className="metric-card card-watermark dashboard-yearly-total">
            <dl>
                <dt>{label}</dt>
                <dd className="metric-value" aria-live="polite">{loading ? <Skeleton className="h-10 w-full max-w-48" /> : amount === null ? '—' : <MinorCurrency value={amount} />}</dd>
            </dl>
            <p className="field-hint mt-2">{description}</p>
            <FormField label={DASHBOARD_LABELS.reportingYear}>
                {props => <NativeSelect {...props} name="reportingYear" value={year} onChange={event => onYearChange(Number(event.target.value))}>
                    {years.map(option => <option value={option} key={option}>{option}</option>)}
                </NativeSelect>}
            </FormField>
        </Card>
    )
}
