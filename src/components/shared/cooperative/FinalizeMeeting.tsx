import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MEETING_LABELS, TRANSACTION_MESSAGES } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { AdminMeeting, FinalizeMeetingRequest } from '@/types/meeting'
import { useAccountRead } from '@/hooks/useAccountRead'
import { formatMeetingTime } from '@/lib/meetings'
import { memberOptionName } from '@/lib/members'
import { notify } from '@/lib/notify'
import { parsePaymentAmount } from '@/lib/transactions'
import { finalizeMeeting, getMeetingFinalizationCandidates } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import { Button } from '@/components/shared/Button'
import { MinorCurrency } from '@/components/shared/currency/minor-currency'
import { FormField } from '@/components/shared/form-field/form-field'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { Checkbox } from '@/components/shared/ui/checkbox'
import { Dialog } from '@/components/shared/ui/dialog'
import { Input } from '@/components/shared/ui/input'

export function FinalizeMeeting({ meeting, session, onFinalized }: {
    meeting: AdminMeeting
    session: AuthSession
    onFinalized: (meeting: AdminMeeting) => void
}) {
    const formId = useId()
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState('')
    const [excludedUserIds, setExcludedUserIds] = useState<number[]>([])
    const [review, setReview] = useState<FinalizeMeetingRequest | null>(null)
    const [amountError, setAmountError] = useState<string>()
    const [saving, setSaving] = useState(false)
    const pending = useRef<AbortController | null>(null)
    useEffect(() => () => pending.current?.abort(), [])

    const read = useCallback((signal: AbortSignal) => getMeetingFinalizationCandidates(session, meeting, signal), [session, meeting])
    const { data: members, loading, error, retry } = useAccountRead(open ? read : null, String(session.user.id))
    const term = search.trim().toLowerCase()
    const visibleMembers = members?.filter(member => [memberOptionName(member), member.email, member.phoneNo]
        .some(value => value.toLowerCase().includes(term)))
    const excused = members?.filter(member => review?.excludedUserIds.includes(member.id)) ?? []

    function changeOpen(next: boolean) {
        if (pending.current) return
        setOpen(next)
        if (!next) {
            retry()
            setSearch('')
            setExcludedUserIds([])
            setReview(null)
            setAmountError(undefined)
        }
    }

    function prepare(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (loading) return
        const value = String(new FormData(event.currentTarget).get('chargeAmount') ?? '').trim()
        const amount = value ? parsePaymentAmount(value) : null
        if (value && amount === null) {
            setAmountError(TRANSACTION_MESSAGES.amountInvalid)
            return
        }
        setReview({ excludedUserIds, ...(amount === null ? {} : { chargeAmount: amount }) })
    }

    async function confirm() {
        if (!review || pending.current || !isValidSession(session) || Date.now() < Date.parse(meeting.heldAt)) return
        const controller = new AbortController()
        pending.current = controller
        setSaving(true)
        try {
            const updated = await finalizeMeeting(session, meeting.id, review, controller.signal)
            if (controller.signal.aborted || !isValidSession(session)) return
            pending.current = null
            changeOpen(false)
            notify.success('Meeting finalized.')
            onFinalized(updated)
        } catch (failure) {
            if (!controller.signal.aborted) notify.error(failure, 'Unable to finalize the meeting.')
        } finally {
            pending.current = null
            if (!controller.signal.aborted) setSaving(false)
        }
    }

    return <>
        <Button onClick={() => changeOpen(true)}>{MEETING_LABELS.finalize}</Button>
        <Dialog open={open} onOpenChange={changeOpen} title={review ? 'Review finalization' : MEETING_LABELS.finalize} busy={saving}
            description="Finalizing closes joining. Eligible members without attendance are marked Absent unless you excuse them."
            footer={review ? <Button variant="danger" loading={saving} onClick={() => void confirm()}>{MEETING_LABELS.finalize}</Button>
                : <Button type="submit" form={formId} disabled={loading}>Review details</Button>}>
            {open && <form id={formId} hidden={!!review} className="settings-form cooperative-form" onSubmit={prepare}>
                <FormField label="Charge per absent member (NGN)" hint="Leave blank to finalize without charges." error={amountError}>
                    {bindings => <Input {...bindings} name="chargeAmount" inputMode="decimal" disabled={!members} onChange={() => setAmountError(undefined)} />}
                </FormField>
                {loading && <p role="status">Loading members without attendance…</p>}
                {error && <div className="settings-form">
                    <p role="alert">{error}</p>
                    <p>Retry to review exclusions or add a charge.</p>
                    <RequestRecovery onRetry={retry} />
                </div>}
                {members && (members.length === 0 ? <p>No eligible members are missing attendance.</p> :
                    <fieldset className="settings-form cooperative-form">
                        <legend className="type-label">Excuse members</legend>
                        <FormField label="Search members">
                            {bindings => <Input {...bindings} type="search" value={search} onChange={event => setSearch(event.target.value)} />}
                        </FormField>
                        {visibleMembers?.length === 0 && <p role="status">No members match your search.</p>}
                        {visibleMembers?.map(member => <Checkbox key={member.id}
                            label={member.fullName && member.fullName !== member.email ? `${memberOptionName(member)} · ${member.email}` : member.email}
                            checked={excludedUserIds.includes(member.id)}
                            onChange={event => {
                                const checked = event.target.checked
                                setExcludedUserIds(current => checked ? [...current, member.id] : current.filter(id => id !== member.id))
                            }} />)}
                    </fieldset>)}
            </form>}
            {review && <div className="settings-form">
                <dl className="detail-list">
                    <div><dt>Meeting</dt><dd>{meeting.title}</dd></div>
                    <div><dt>Scheduled for</dt><dd><time dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time></dd></div>
                    <div><dt>Members to excuse</dt><dd>{excused.length ? excused.map(memberOptionName).join(', ') : 'None'}</dd></div>
                    {members && <div><dt>Expected absent members</dt><dd>{members.length - excused.length}</dd></div>}
                    <div><dt>Charge per absent member</dt><dd>{review.chargeAmount ? <MinorCurrency value={review.chargeAmount} /> : 'No charge'}</dd></div>
                </dl>
                <p>The server checks eligibility and attendance when you confirm.</p>
                <div><Button variant="outline" disabled={saving} onClick={() => setReview(null)}>Edit details</Button></div>
            </div>}
        </Dialog>
    </>
}
