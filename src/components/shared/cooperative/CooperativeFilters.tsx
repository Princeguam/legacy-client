import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { COMMON_LABELS } from '@/constants/strings'
import { Button } from '@/components/shared/Button'
import { FormField } from '@/components/shared/form-field/form-field'
import { Card } from '@/components/shared/ui/card'
import { Input } from '@/components/shared/ui/input'
import { NativeSelect } from '@/components/shared/ui/native-select'

export function CooperativeFilters({ label, searchLabel, search, onSearch, onClear, children }: {
    label: string
    searchLabel: string
    search: string
    onSearch: (value: string) => void
    onClear: () => void
    children: ReactNode
}) {
    return <Card className="product-card cooperative-filters" aria-label={label}>
        <div className="cooperative-filter-fields">
            <FormField label={searchLabel}>{bindings => <div className="filter-search">
                <Search aria-hidden="true" />
                <Input {...bindings} name="q" type="search" value={search} onChange={event => onSearch(event.target.value)} />
            </div>}</FormField>
            {children}
        </div>
        <div className="inline-actions"><Button variant="ghost" onClick={onClear}>{COMMON_LABELS.clearFilters}</Button></div>
    </Card>
}

export function CooperativeFilterSelect({ label, name, value, options, onChange }: {
    label: string
    name: string
    value: string
    options: Readonly<Record<string, string>>
    onChange: (value: string) => void
}) {
    return <FormField label={label}>{bindings => <NativeSelect {...bindings} name={name} value={value} onChange={event => onChange(event.target.value)}>
        {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </NativeSelect>}</FormField>
}
