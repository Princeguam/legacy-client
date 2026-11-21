import { useEffect, useRef, useState } from 'react'
import { BANK_ACCOUNT_ACTIVITY_LABELS, BANK_ACCOUNT_ACTIVITY_MESSAGES, BANK_ACCOUNT_STATUS_LABELS, COMMON_LABELS } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { BankAccount } from '@/types/bank-account'
import { Button } from '@/components/shared/Button'
import { Dialog } from '@/components/shared/ui/dialog'
import { NativeSelect } from '@/components/shared/ui/native-select'
import { setBankAccountActivity } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import { bankAccountLabel } from '@/lib/bank-accounts'
import { notify } from '@/lib/notify'
import './bank-account-actions.css'

export function BankAccountActions({ bank, session, disabled, onUpdated }: { bank: BankAccount; session: AuthSession | null; disabled: boolean; onUpdated: () => void }) {
  const [change, setChange] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const pending = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const action = change ?? !bank.isActive
  const label = BANK_ACCOUNT_ACTIVITY_LABELS[action ? 'activate' : 'deactivate']
  useEffect(() => () => controller.current?.abort(), [])

  async function confirm() {
    if (pending.current || change === null || !session || !isValidSession(session)) return
    pending.current = true
    setSaving(true)
    const request = new AbortController()
    controller.current = request
    try {
      await setBankAccountActivity(session, bank.id, change, request.signal)
      if (request.signal.aborted || !isValidSession(session)) return
      setChange(null)
      notify.success(change ? BANK_ACCOUNT_ACTIVITY_MESSAGES.activated : BANK_ACCOUNT_ACTIVITY_MESSAGES.deactivated)
      onUpdated()
    } catch (error) { if (!request.signal.aborted) notify.error(error, BANK_ACCOUNT_ACTIVITY_MESSAGES.failed) }
    finally { pending.current = false; if (!request.signal.aborted) setSaving(false) }
  }

  return <>
    <NativeSelect className="bank-account-actions" aria-label={`${COMMON_LABELS.actions}: ${bankAccountLabel(bank)}`} value={String(bank.isActive)} disabled={disabled || saving || !session} onChange={event => { if (event.target.value === String(!bank.isActive)) setChange(!bank.isActive) }}>
      <option value="true">{BANK_ACCOUNT_STATUS_LABELS.active}</option>
      <option value="false">{BANK_ACCOUNT_STATUS_LABELS.inactive}</option>
    </NativeSelect>
    <Dialog mobileSize="content" open={change !== null} onOpenChange={open => { if (!open) setChange(null) }} title={label} description={action ? 'Make this account available when members record payments.' : 'Remove this account from the payment-bank selection.'} busy={saving} footer={<Button variant={action ? 'primary' : 'danger'} loading={saving} onClick={confirm}>{label}</Button>}>
      <dl className="detail-list"><div><dt>Bank</dt><dd>{bank.bankName}</dd></div><div><dt>Account name</dt><dd>{bank.accountName}</dd></div><div><dt>Account number</dt><dd className="financial">{bank.accountNumber}</dd></div></dl>
    </Dialog>
  </>
}
