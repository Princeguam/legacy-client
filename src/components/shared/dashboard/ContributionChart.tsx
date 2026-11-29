import { useEffect, useId, useRef, useState } from 'react'
import { APP_CURRENCY, APP_LOCALE, DASHBOARD_RANGES, LEDGER_TIME_ZONE } from '@/constants/strings'
import { MONEY_MINOR_UNIT_FACTOR } from '@/constants/values'
import type { DashboardChartMonth, DashboardRange } from '@/types/dashboard'
import { Button } from '@/components/shared/Button'
import { Card } from '@/components/shared/ui/card'
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell, TableCaption } from '@/components/shared/Table'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { formatMinorCurrency } from '@/lib/format-minor-currency'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'

const ranges = Object.keys(DASHBOARD_RANGES).map(months => Number(months) as DashboardRange)
const shortMonth = new Intl.DateTimeFormat(APP_LOCALE, { month: 'short', timeZone: LEDGER_TIME_ZONE })
const fullMonth = new Intl.DateTimeFormat(APP_LOCALE, { month: 'long', year: 'numeric', timeZone: LEDGER_TIME_ZONE })
const compact = new Intl.NumberFormat(APP_LOCALE, { style: 'currency', currency: APP_CURRENCY, notation: 'compact', maximumFractionDigits: 1 })
const label = 'Monthly confirmed deposits'

export function ContributionChart({ history, year, range, onRangeChange, monthlyLabel, loading, error, onRetry }: {
    history: DashboardChartMonth[]
    year: number
    range: DashboardRange
    onRangeChange: (range: DashboardRange) => void
    monthlyLabel: string
    loading: boolean
    error?: string
    onRetry: () => void
}) {
    const [showData, setShowData] = useState(false)
    const [chartWidth, setChartWidth] = useState(720)
    const chartRef = useRef<SVGSVGElement>(null)
    const titleId = useId(), tableId = useId()
    const showChart = history.length > 0 && !loading && !error
    useEffect(() => {
        if (!showChart) return
        const chart = chartRef.current
        if (!chart || typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(entries => {
            const width = entries[0]?.contentRect.width
            if (width) setChartWidth(Math.max(240, Math.round(width)))
        })
        observer.observe(chart)
        return () => observer.disconnect()
    }, [showChart])

    const selected = history
    const first = selected[0]
    const last = selected.at(-1)
    const amounts = selected.map(item => BigInt(item.amount))
    const maxAmount = amounts.reduce((max, value) => value > max ? value : max, 0n)
    const scale = maxAmount || BigInt(MONEY_MINOR_UNIT_FACTOR)
    const plotEnd = chartWidth - 24
    const points = selected.map((item, index) => ({
        ...item,
        x: 80 + index * (plotEnd - 80) / Math.max(1, selected.length - 1),
        y: 200 - Number(amounts[index] * 16000n / scale) / 100,
    }))
    const period = first && last ? `${fullMonth.format(new Date(first.month))} – ${fullMonth.format(new Date(last.month))}` : String(year)

    return <Card className="product-card" aria-busy={loading || undefined}>
        <div className="card-heading">
            <div><h2 id={titleId} className="type-title">The long view</h2><p className="type-label">{label} · {period}</p></div>
            <div className="segment-group" role="group" aria-label="Chart period">
                {ranges.map(option => <button type="button" key={option} aria-pressed={option === range}
                    onClick={() => onRangeChange(option)}>{DASHBOARD_RANGES[option]}</button>)}
            </div>
        </div>
        {loading ? <PageLoader /> : error ? <><p role="alert">{error}</p><RequestRecovery onRetry={onRetry} /></> : last ? <>
            <figure className="chart-figure" aria-labelledby={titleId}>
                <svg ref={chartRef} className="contribution-chart" viewBox={`0 0 ${chartWidth} 250`} role="img" aria-label={`${label}, ${period}. Full amounts in the data table.`}>
                    {[0n, scale / 2n, scale].map((amount, index) => <g key={index}>
                        <line className="chart-grid" x1={80} x2={plotEnd} y1={200 - index * 80} y2={200 - index * 80} />
                        <text className="chart-label" x={0} y={205 - index * 80}>{amount < 100000n
                            ? formatMinorCurrency(amount.toString()) : compact.format(amount / BigInt(MONEY_MINOR_UNIT_FACTOR))}</text>
                    </g>)}
                    <polyline key={`${year}:${range}`} pathLength={1} className="chart-line" points={points.map(point => `${point.x},${point.y}`).join(' ')} />
                    {points.map((point, index) => <g key={point.month}>
                        <circle className="chart-point" cx={point.x} cy={point.y} r={3} />
                        {(index === 0 || index === points.length - 1 || (chartWidth >= 480 && index % 2 === 0)) &&
                            <text className="chart-label" x={point.x} y={240} textAnchor="middle">{shortMonth.format(new Date(point.month))}</text>}
                    </g>)}
                </svg>
                <figcaption className="type-label">Confirmed deposits for this period <MinorCurrency value={last.cumulative} />.</figcaption>
            </figure>
            <Button className="chart-data-toggle" variant="ghost" aria-expanded={showData} aria-controls={showData ? tableId : undefined}
                onClick={() => setShowData(!showData)}>{showData ? 'Hide' : 'View'} data table</Button>
            {showData && <div id={tableId} className="table-region" role="region" aria-label="Chart data" tabIndex={0}>
                <Table>
                    <TableCaption>Confirmed deposits · {period} · Nigerian naira</TableCaption>
                    <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="numeric">{monthlyLabel}</TableHead><TableHead className="numeric">Cumulative</TableHead></TableRow></TableHeader>
                    <TableBody>{selected.map(item => <TableRow key={item.month}>
                        <TableCell>{fullMonth.format(new Date(item.month))}</TableCell>
                        <TableCell className="numeric"><MinorCurrency value={item.amount} /></TableCell>
                        <TableCell className="numeric"><MinorCurrency value={item.cumulative} /></TableCell>
                    </TableRow>)}</TableBody>
                </Table>
            </div>}
        </> : <p>No chart data for {year}.</p>}
    </Card>
}
