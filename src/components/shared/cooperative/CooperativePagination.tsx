import { useRef } from 'react'
import type { PaginatedApiData } from '@/types/api'
import { APP_LOCALE, COMMON_LABELS } from '@/constants/strings'
import { Button } from '@/components/shared/Button'

const number = new Intl.NumberFormat(APP_LOCALE)

export function CooperativePagination({ data, pageSize, label, onPageChange }: {
    data: PaginatedApiData<unknown>
    pageSize: number
    label: string
    onPageChange: (page: number) => void
}) {
    const controls = useRef<HTMLElement>(null)
    const { page, count, totalPages, totalItems } = data
    if (!count) return null
    const first = (page - 1) * pageSize + 1

    function move(next: number) {
        if (next === 1 || next === totalPages) controls.current?.focus({ preventScroll: true })
        onPageChange(next)
    }

    return <div className="pagination">
        <p className="type-label" role="status">{number.format(first)}–{number.format(first + count - 1)} of {number.format(totalItems)}</p>
        <nav ref={controls} tabIndex={-1} className="pagination-controls" aria-label={label}>
            <Button variant="outline" disabled={page <= 1} onClick={() => move(page - 1)}>{COMMON_LABELS.previous}</Button>
            <span className="type-label" aria-current="page">Page {number.format(page)} of {number.format(totalPages)}</span>
            <Button variant="outline" disabled={page >= totalPages} onClick={() => move(page + 1)}>{COMMON_LABELS.next}</Button>
        </nav>
    </div>
}
