import { Search } from 'lucide-react'
import { COMMON_LABELS, PAYMENT_SORTS, PAYMENT_STATUS, PAYMENT_STATUS_LABELS } from '@/constants/strings'
import { REPORTING_YEARS } from '@/constants/values'
import type { TransactionListQuery } from '@/types/transaction'
import { Button } from '@/components/shared/Button'
import { Card } from '@/components/shared/ui/card'
import { Input } from '@/components/shared/ui/input'
import { DateInput } from '@/components/shared/ui/date-input'
import { NativeSelect } from '@/components/shared/ui/native-select'
import { FormField } from '@/components/shared/form-field/form-field'

export function TransactionFilters({ query, allowNoteSort = true, queryError, searchValue, filter, onClear }: { query: TransactionListQuery; allowNoteSort?: boolean; queryError: string | null; searchValue: string; filter: (key: string, value: string) => void; onClear: () => void }) {
  return (
    <Card className="product-card transaction-filters" aria-label="Transaction filters"><div className="transaction-filter-fields">
      <FormField label="Search transactions">{bindings => <div className="filter-search"><Search aria-hidden="true" /><Input {...bindings} type="search" value={searchValue} onChange={event => filter('q', event.target.value)} placeholder="Payment note or status" /></div>}</FormField>
      <FormField label={COMMON_LABELS.status}>{bindings => <NativeSelect {...bindings} value={query.status} onChange={event => filter('status', event.target.value)}><option value="">{COMMON_LABELS.allStatuses}</option>{Object.values(PAYMENT_STATUS).map(status => <option key={status} value={status}>{PAYMENT_STATUS_LABELS[status]}</option>)}</NativeSelect>}</FormField>
      <FormField label="Payment year">
        {bindings => <NativeSelect {...bindings} name="period" value={query.period ?? ''} onChange={event => filter('period', event.target.value)}>
          <option value="">{COMMON_LABELS.allYears}</option>
          {REPORTING_YEARS.map(year => <option key={year} value={year}>{year}</option>)}
        </NativeSelect>}
      </FormField>
      <FormField label="From payment period">{bindings => <DateInput {...bindings} type="date" value={query.from} onChange={event => filter('start', event.target.value)} />}</FormField>
      <FormField label="To payment period" error={queryError ?? undefined}>{bindings => <DateInput {...bindings} type="date" value={query.to} onChange={event => filter('end', event.target.value)} />}</FormField>
      <FormField label="Sort transactions">{bindings => <NativeSelect {...bindings} value={query.sort} onChange={event => filter('sort', event.target.value)}>{Object.entries(PAYMENT_SORTS).filter(([, sort]) => allowNoteSort || sort.by !== 'note').map(([value, sort]) => <option key={value} value={value}>{sort.label}</option>)}</NativeSelect>}</FormField>
    </div><div className="transaction-filter-footer"><p className="type-label">Dates filter payment periods inclusively.</p><Button variant="ghost" onClick={() => onClear()}>{COMMON_LABELS.clearFilters}</Button></div></Card>
  )
}
