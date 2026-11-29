import { COMMON_LABELS, PAYMENT_TYPE_LABELS, ROLE_LABELS } from '@/constants/strings'
import { TRANSACTION_LIMITS } from '@/constants/values'
import type { ApiTransaction } from '@/types/transaction'
import { FileText } from 'lucide-react'
import { Button } from '@/components/shared/Button'
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell, TableCaption } from '@/components/shared/Table'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { PaymentStatusBadge } from '@/components/shared/transactions/PaymentStatusBadge'
import { formatPaymentDate } from '@/lib/transactions'

export function TransactionList({ rows, admin = false, disabled = false, onSelect }: { rows: ApiTransaction[]; admin?: boolean; disabled?: boolean; onSelect?: (record: ApiTransaction) => void }) {
  const memberName = (row: ApiTransaction) => [row.depositedBy.firstName, row.depositedBy.middleName, row.depositedBy.lastName].filter(Boolean).join(' ') || row.depositedBy.email
  return <>
    <p className="table-scroll-hint type-caption">{COMMON_LABELS.tableScrollHint}</p>
    <div className="table-region transactions-table" role="region" aria-label="Transactions table" tabIndex={0}>
      <Table>
        <TableCaption className="sr-only">Payment transactions, with payment periods, payment dates, currency and exact amounts</TableCaption>
        <TableHeader><TableRow>
          <TableHead>{COMMON_LABELS.paymentPeriod}</TableHead>
          <TableHead>{COMMON_LABELS.paymentDate}</TableHead>
          <TableHead>{COMMON_LABELS.type}</TableHead>
          <TableHead>{COMMON_LABELS.status}</TableHead>
          <TableHead className="numeric">{COMMON_LABELS.amount}</TableHead>
          {admin && <TableHead>{ROLE_LABELS.user}</TableHead>}
          <TableHead>{COMMON_LABELS.description}</TableHead>
          {onSelect && <TableHead>{COMMON_LABELS.details}</TableHead>}
        </TableRow></TableHeader>
        <TableBody>{rows.map(row => {
          const characters = onSelect && row.note ? Array.from(row.note) : []
          const preview = characters.length > TRANSACTION_LIMITS.descriptionPreview
            ? `${characters.slice(0, TRANSACTION_LIMITS.descriptionPreview).join('').trimEnd()}...` : null

          return <TableRow key={row.id}>
            <TableCell>{formatPaymentDate(row.period, true)}</TableCell>
            <TableCell>{formatPaymentDate(row.depositedAt)}</TableCell>
            <TableCell>{PAYMENT_TYPE_LABELS[row.type]}</TableCell>
            <TableCell><PaymentStatusBadge status={row.status} /></TableCell>
            <TableCell className="numeric"><MinorCurrency value={row.amount} currency={row.currency} /></TableCell>
            {admin && <TableCell>{memberName(row)}</TableCell>}
            <TableCell>{preview ? <span title={row.note ?? undefined}>{preview}</span> : row.note || COMMON_LABELS.notProvided}</TableCell>
            {onSelect && <TableCell><Button variant="primary" disabled={disabled} onClick={() => onSelect(row)} aria-label={`View ${formatPaymentDate(row.period, true)} transaction paid ${formatPaymentDate(row.depositedAt)}${admin ? ` by ${memberName(row)}` : ''}`}>{COMMON_LABELS.view}</Button></TableCell>}
          </TableRow>
        })}</TableBody>
      </Table>
    </div>

    {!rows.length && <div className="empty-state"><FileText aria-hidden="true" /><h3 className="type-title">No transactions found</h3><p>Payments will appear here once they are recorded.</p></div>}
  </>
}
