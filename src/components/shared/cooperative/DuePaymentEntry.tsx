import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { BANK_ACCOUNT_MESSAGES, COMMON_LABELS, PAYMENT_MESSAGES } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import { bankAccountLabel } from '@/lib/bank-accounts'
import { notify } from '@/lib/notify'
import { localToday } from '@/lib/transaction-drafts'
import { formatPaymentDate, validPaymentDate } from '@/lib/transactions'
import { useAccountRead } from '@/hooks/useAccountRead'
import { useBankAccountOptions } from '@/hooks/useBankAccountOptions'
import { useFileSelection } from '@/hooks/useFileSelection'
import { isValidSession } from '@/services/authService'
import { submitDuePayment } from '@/services/userService'
import { getDueOptions } from '@/services/utilService'
import { Button } from '@/components/shared/Button'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { FormField } from '@/components/shared/form-field/form-field'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { FilePicker } from '@/components/shared/receipt/FilePicker'
import { BankAccountSelect } from '@/components/shared/transactions/BankAccountSelect'
import { DateInput } from '@/components/shared/ui/date-input'
import { Dialog } from '@/components/shared/ui/dialog'
import { NativeSelect } from '@/components/shared/ui/native-select'

const submitLabel = 'Submit dues payment'

export function DuePaymentEntry({ session, onSaved }: { session: AuthSession; onSaved: () => void }) {
    const [open, setOpen] = useState(false)
    const trigger = useRef<HTMLButtonElement>(null)
    function close() {
        setOpen(false)
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }))
    }
    return <>
        <Button primaryAction ref={trigger} onClick={() => setOpen(true)}><Plus aria-hidden="true" />{submitLabel}</Button>
        {open && <DuePaymentDialog session={session} onClose={close} onSaved={() => { close(); onSaved() }} />}
    </>
}

function DuePaymentDialog({ session, onClose, onSaved }: { session: AuthSession; onClose: () => void; onSaved: () => void }) {
    const formId = useId()
    const [dueId, setDueId] = useState('')
    const [bankId, setBankId] = useState('')
    const [period, setPeriod] = useState(() => localToday().slice(0, 7))
    const [review, setReview] = useState(false)
    const [saving, setSaving] = useState(false)
    const pending = useRef<AbortController | null>(null)
    const receipt = useFileSelection('receipt', session)
    const banks = useBankAccountOptions(session, false)
    const readDues = useCallback((signal: AbortSignal) => getDueOptions(session, signal), [session])
    const options = useAccountRead(readDues, String(session.user.id))
    const due = options.data?.find(item => String(item.id) === dueId)
    const bank = banks.accounts.find(item => String(item.id) === bankId && item.isActive)
    const ready = !!due && !!bank && validPaymentDate(`${period}-01`) && !!receipt.uploadedUrl && receipt.ready
    useEffect(() => () => pending.current?.abort(), [])

    function prepare(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (ready) setReview(true)
    }

    async function save() {
        if (pending.current || !review || !ready || !due || !bank || !receipt.uploadedUrl || !isValidSession(session)) return
        const controller = new AbortController()
        pending.current = controller
        setSaving(true)
        try {
            await submitDuePayment(session.accessToken, session.user, {
                due, bankAccountId: bank.id, period, attachmentUrl: receipt.uploadedUrl,
            }, controller.signal)
            if (!controller.signal.aborted && isValidSession(session)) {
                notify.success('Your dues payment has been submitted for review.')
                onSaved()
            }
        } catch (error) {
            if (!controller.signal.aborted) notify.error(error, PAYMENT_MESSAGES.saveFailed)
        } finally {
            pending.current = null
            if (!controller.signal.aborted) setSaving(false)
        }
    }

    return <Dialog open onOpenChange={next => { if (!next && !pending.current) onClose() }}
        title={review ? 'Review dues payment' : submitLabel} busy={saving}
        description={review ? 'Check the due, bank account, payment period and receipt before submitting.' : 'Select the due and bank account, then attach your payment receipt.'}
        footer={review ? <Button loading={saving} disabled={!ready} onClick={() => void save()}>{submitLabel}</Button>
            : <Button type="submit" form={formId} disabled={!ready}>Review payment</Button>}>
        {review && due && bank ? <div className="settings-form">
            <dl className="detail-list">
                <div><dt>Due</dt><dd>{due.name}</dd></div>
                <div><dt>{COMMON_LABELS.amount}</dt><dd><MinorCurrency value={due.amount} /></dd></div>
                <div><dt>{BANK_ACCOUNT_MESSAGES.label}</dt><dd>{bankAccountLabel(bank)}</dd></div>
                <div><dt>Payment period</dt><dd>{formatPaymentDate(`${period}-01`, true)}</dd></div>
                <div><dt>Receipt</dt><dd>{receipt.file?.name}</dd></div>
            </dl>
            <div><Button variant="outline" disabled={saving} onClick={() => setReview(false)}>Edit details</Button></div>
        </div> : <form id={formId} className="settings-form cooperative-form" onSubmit={prepare}>
            <FormField label="Due" hint={options.loading ? 'Loading dues…' : options.data?.length === 0 ? 'No active dues are available.' : undefined}>
                {bindings => <NativeSelect {...bindings} name="duesTypeId" required disabled={!options.data?.length}
                    aria-busy={options.loading || undefined} value={dueId} onChange={event => setDueId(event.target.value)}>
                    <option value="">Select a due</option>
                    {options.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </NativeSelect>}
            </FormField>
            {options.error && <><p role="alert">{options.error}</p><RequestRecovery onRetry={options.retry} /></>}
            {due && <div><p className="type-label">Due amount</p><MinorCurrency value={due.amount} />{due.description && <p>{due.description}</p>}</div>}
            <BankAccountSelect accounts={banks.accounts} value={bankId} onChange={setBankId}
                loading={banks.loading} failed={banks.failed} onRetry={banks.retry} />
            <FormField label="Payment period">{bindings => <DateInput {...bindings} name="period" type="month" required
                value={period} onChange={event => setPeriod(event.target.value)} />}</FormField>
            <FilePicker selection={receipt} kind="receipt" required />
        </form>}
    </Dialog>
}
