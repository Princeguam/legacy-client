import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { COOPERATIVE_TITLE_MAX_LENGTH, TRANSACTION_LIMITS } from '@/constants/values'
import { parsePaymentAmount, formatPaymentDate, validPaymentDate } from '@/lib/transactions'
import { COMMON_LABELS, DUE_LABELS, TRANSACTION_MESSAGES } from '@/constants/strings'
import { notify } from '@/lib/notify'
import { createDue } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import type { AuthSession } from '@/types/Auth'
import type { CreateDueRequest } from '@/types/obligation'
import { Button } from '@/components/shared/Button'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { FormField } from '@/components/shared/form-field/form-field'
import { DateInput } from '@/components/shared/ui/date-input'
import { Dialog } from '@/components/shared/ui/dialog'
import { Input } from '@/components/shared/ui/input'
import { Textarea } from '@/components/shared/ui/textarea'

export function CreateDue({ session, onCreated }: { session: AuthSession; onCreated: () => void }) {
    const formId = useId()
    const [open, setOpen] = useState(false)
    const [review, setReview] = useState<CreateDueRequest | null>(null)
    const [error, setError] = useState<{ field: string; message: string } | null>(null)
    const [saving, setSaving] = useState(false)
    const pending = useRef<AbortController | null>(null)
    useEffect(() => () => pending.current?.abort(), [])

    function prepare(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        const name = String(fields.get('title')).trim()
        const amount = parsePaymentAmount(String(fields.get('amount')))
        const description = String(fields.get('description')).trim()
        const dueDate = String(fields.get('dueDate'))
        if (!name) { setError({ field: 'title', message: 'Enter a due name.' }); return }
        if (!amount) { setError({ field: 'amount', message: TRANSACTION_MESSAGES.amountInvalid }); return }
        if (!validPaymentDate(dueDate)) { setError({ field: 'dueDate', message: 'Choose a valid payment deadline.' }); return }
        if (!description) { setError({ field: 'description', message: 'Enter a description.' }); return }
        setReview({ name, amount, description, dueDate })
    }

    function close(next: boolean) {
        if (pending.current) return
        setOpen(next)
        if (!next) { setReview(null); setError(null) }
    }

    async function save() {
        if (!review || pending.current || !isValidSession(session)) return
        const controller = new AbortController()
        pending.current = controller
        setSaving(true)
        try {
            await createDue(session, review, controller.signal)
            if (controller.signal.aborted || !isValidSession(session)) return
            pending.current = null
            close(false)
            notify.success('Due published.')
            onCreated()
        } catch (error) {
            if (!controller.signal.aborted) notify.error(error, 'Unable to publish the due.')
        } finally {
            pending.current = null
            if (!controller.signal.aborted) setSaving(false)
        }
    }

    return <>
        <Button primaryAction onClick={() => setOpen(true)}><Plus aria-hidden="true" />{DUE_LABELS.create}</Button>
        <Dialog open={open} onOpenChange={close} title={review ? DUE_LABELS.review : DUE_LABELS.create} busy={saving}
            description="Publish a due for all members."
            footer={review
                ? <Button loading={saving} onClick={() => void save()}>{DUE_LABELS.create}</Button>
                : <Button form={formId} type="submit">Review details</Button>}>
            {open && <form id={formId} hidden={!!review} className="settings-form cooperative-form" onSubmit={prepare} onChange={() => setError(null)}>
                <FormField label={DUE_LABELS.name} error={error?.field === 'title' ? error.message : undefined}>
                    {props => <Input {...props} name="title" maxLength={COOPERATIVE_TITLE_MAX_LENGTH} required />}
                </FormField>
                <div className="form-grid">
                    <FormField label="Amount (NGN)" error={error?.field === 'amount' ? error.message : undefined}>
                        {props => <Input {...props} name="amount" inputMode="decimal" required />}
                    </FormField>
                    <FormField label={DUE_LABELS.deadline} error={error?.field === 'dueDate' ? error.message : undefined}>
                        {props => <DateInput {...props} name="dueDate" required />}
                    </FormField>
                </div>
                <FormField label={COMMON_LABELS.description} error={error?.field === 'description' ? error.message : undefined}>
                    {props => <Textarea {...props} name="description" maxLength={TRANSACTION_LIMITS.notes} required />}
                </FormField>
            </form>}
            {review && <div className="settings-form"><dl className="detail-list">
                <div><dt>{DUE_LABELS.name}</dt><dd>{review.name}</dd></div>
                <div><dt>Recipients</dt><dd>All members</dd></div>
                <div><dt>{DUE_LABELS.amountPerMember}</dt><dd><MinorCurrency value={review.amount} /></dd></div>
                <div><dt>{DUE_LABELS.deadline}</dt><dd>{formatPaymentDate(review.dueDate)}</dd></div>
                <div><dt>{COMMON_LABELS.description}</dt><dd>{review.description}</dd></div>
            </dl><div><Button variant="outline" disabled={saving} onClick={() => setReview(null)}>Edit details</Button></div></div>}
        </Dialog>
    </>
}
