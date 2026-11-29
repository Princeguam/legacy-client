import { notify } from '@/lib/notify'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useEffect, useRef, useState } from 'react'
import { COMMON_LABELS, PAYMENT_MESSAGES, PAYMENT_REVIEW_LABELS, PAYMENT_STATUS, PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS, USER_ROLES } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { ApiTransaction, TransactionScope } from '@/types/transaction'
import { Button } from '@/components/shared/Button'
import { Dialog } from '@/components/shared/ui/dialog'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { PaymentStatusBadge } from './PaymentStatusBadge'
import { ReceiptAttachment } from '@/components/shared/receipt/ReceiptAttachment'
import { FormField } from '@/components/shared/form-field/form-field'
import { NativeSelect } from '@/components/shared/ui/native-select'
import './transaction-details.css'
import { formatPaymentDate } from '@/lib/transactions'
import { isValidSession } from '@/services/authService'
import { getTransaction } from '@/services/userService'
import { getMemberTransaction, getTransaction as getAdminTransaction, reviewDuePayment, reviewMemberTransaction, reviewTransaction } from '@/services/adminService'
import { ApiError } from '@/services/apiClient'

export function PaymentInformation({ record, showMember = true }: { record: ApiTransaction; showMember?: boolean }) {
  return <dl className="payment-details-grid">
    <div><dt>{COMMON_LABELS.amount}</dt><dd><MinorCurrency value={record.amount} currency={record.currency} /></dd></div>
    <div><dt>{COMMON_LABELS.status}</dt><dd><PaymentStatusBadge status={record.status} /></dd></div>
    <div><dt>{COMMON_LABELS.type}</dt><dd>{PAYMENT_TYPE_LABELS[record.type]}</dd></div>
    {showMember && <div className="payment-details-wide"><dt>Member</dt><dd>{[record.depositedBy.firstName, record.depositedBy.middleName, record.depositedBy.lastName].filter(Boolean).join(' ')}<br />{record.depositedBy.email}</dd></div>}
    <div><dt>Payment period</dt><dd>{formatPaymentDate(record.period, true)}</dd></div>
    <div><dt>Payment date</dt><dd>{formatPaymentDate(record.depositedAt)}</dd></div>
    <div><dt>Bank</dt><dd>{record.bankAccount.bankName}</dd></div>
    <div><dt>Account name</dt><dd>{record.bankAccount.accountName}</dd></div>
    <div><dt>Account number</dt><dd className="financial">{record.bankAccount.accountNumber}</dd></div>
    <div className="payment-details-wide"><dt>Note</dt><dd>{record.note || COMMON_LABELS.notProvided}</dd></div>
    <div><dt>Submitted by</dt><dd>{record.source === 'Admin' ? 'Administrator' : 'Member'}</dd></div>
    <div><dt>Reviewed by</dt><dd>{record.reviewedBy ? [record.reviewedBy.firstName, record.reviewedBy.lastName].join(' ') : COMMON_LABELS.notProvided}</dd></div>
    <div><dt>Reviewed on</dt><dd>{formatPaymentDate(record.reviewedAt)}</dd></div>
    <div className="payment-details-wide"><dt>Receipt</dt><dd><ReceiptAttachment url={record.attachmentUrl} /></dd></div>
  </dl>
}

type ReviewDecision = typeof PAYMENT_STATUS.confirmed | typeof PAYMENT_STATUS.rejected

export function TransactionDetails({ id, session, scope, expectedPayment, open, onOpenChange, onReviewed }: {
  id: number
  session: AuthSession
  scope: TransactionScope | { kind: 'due'; dueId: number }
  expectedPayment?: Pick<ApiTransaction, 'userId' | 'type'>
  open: boolean
  onOpenChange: (open: boolean) => void
  onReviewed: (message: string) => void
}) {
  const [record, setRecord] = useState<ApiTransaction | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [decision, setDecision] = useState<ReviewDecision | null>(null)
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  const mutation = useRef<AbortController | null>(null)
  const system = scope.kind === 'system' || scope.kind === 'due'
  const memberId = scope.kind === 'member' ? scope.memberId : undefined
  const dueId = scope.kind === 'due' ? scope.dueId : undefined
  const canReview = scope.kind !== 'personal' && session.user.role === USER_ROLES.admin
  const pendingReview = canReview && record?.status === PAYMENT_STATUS.pending && (dueId === undefined || record.reviewedById === null)
  const showMember = system || session.user.role === USER_ROLES.user
  const expectedUserId = expectedPayment?.userId
  const expectedType = expectedPayment?.type
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const request = memberId !== undefined ? getMemberTransaction(session, memberId, id, controller.signal) : system ? getAdminTransaction(session, id, controller.signal) : getTransaction(session.accessToken, session.user, id, controller.signal)
    request.then(data => {
      if (expectedUserId !== undefined && (data.userId !== expectedUserId || data.type !== expectedType)) {
        throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
      }
      if (!controller.signal.aborted && isValidSession(session)) setRecord(data)
    }).catch(error => { if (!controller.signal.aborted) { setError('failed'); notify.error(error, PAYMENT_MESSAGES.loadFailed) } })
    return () => controller.abort()
  }, [session, system, id, memberId, attempt, open, expectedUserId, expectedType])
  useEffect(() => () => mutation.current?.abort(), [])

  async function review() {
    if (!open || !pendingReview || submitting.current || decision === null || !record) return
    const accepted = decision === PAYMENT_STATUS.confirmed
    submitting.current = true
    setSaving(true)

    const controller = new AbortController()
    mutation.current = controller
    try {
      if (dueId !== undefined) await reviewDuePayment(session, dueId, record, accepted, controller.signal)
      else if (memberId === undefined) await reviewTransaction(session, record, accepted, controller.signal)
      else await reviewMemberTransaction(session, memberId, record, accepted, controller.signal)
      if (controller.signal.aborted || !isValidSession(session)) return
      onOpenChange(false)
      onReviewed(accepted ? PAYMENT_MESSAGES.approved : PAYMENT_MESSAGES.rejected)
    } catch (error) { if (!controller.signal.aborted) notify.error(error, PAYMENT_MESSAGES.reviewFailed) }
    finally { submitting.current = false; if (!controller.signal.aborted) setSaving(false) }
  }

  const rejection = decision === PAYMENT_STATUS.rejected
  const actionLabel = decision === null ? PAYMENT_REVIEW_LABELS.apply : rejection ? PAYMENT_REVIEW_LABELS.reject : PAYMENT_REVIEW_LABELS.confirm

  return <Dialog size="wide" open={open} onOpenChange={onOpenChange} title={COMMON_LABELS.transactionDetails}
    description="Payment details from the cooperative record." busy={saving}
    footer={open && pendingReview && <Button variant={rejection ? 'danger' : 'primary'}
      disabled={decision === null} loading={saving} onClick={review}>{actionLabel}</Button>}>
    {open && (error ? <RequestRecovery onRetry={() => { setError(''); setAttempt(value => value + 1) }} /> : !record ? <PageLoader />
      : <div className="transaction-details">
        {pendingReview && <section className="transaction-review-actions" aria-label={PAYMENT_REVIEW_LABELS.title}>
          <h3 className="type-title">{PAYMENT_REVIEW_LABELS.title}</h3>
          <p className="type-label">This payment is pending. Check the receipt before confirming or rejecting it.</p>
          <FormField label="Change transaction status">{bindings => <NativeSelect {...bindings} data-transaction-status
            value={decision ?? PAYMENT_STATUS.pending} disabled={saving} onChange={event => {
              const next = event.target.value
              setDecision(next === PAYMENT_STATUS.confirmed || next === PAYMENT_STATUS.rejected ? next : null)
            }}>
            <option value={PAYMENT_STATUS.pending}>{PAYMENT_STATUS_LABELS[PAYMENT_STATUS.pending]}</option>
            <option value={PAYMENT_STATUS.confirmed}>{PAYMENT_STATUS_LABELS[PAYMENT_STATUS.confirmed]}</option>
            <option value={PAYMENT_STATUS.rejected}>{PAYMENT_STATUS_LABELS[PAYMENT_STATUS.rejected]}</option>
          </NativeSelect>}</FormField>
        </section>}
        <PaymentInformation record={record} showMember={showMember} />
      </div>)}
  </Dialog>
}
