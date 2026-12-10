import { useEffect, useId, useRef, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { COMMON_LABELS, MEETING_LABELS } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { AdminMeeting, ScheduleMeetingRequest } from '@/types/meeting'
import { formatMeetingTime } from '@/lib/meetings'
import { notify } from '@/lib/notify'
import { scheduleMeeting, updateMeeting } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import { meetingUpdateBody } from '@/services/meetingRequest'
import { Button } from '@/components/shared/Button'
import { Dialog } from '@/components/shared/ui/dialog'
import { MeetingForm } from './MeetingForm'

export function MeetingEditor({ session, meeting, onSaved }: {
    session: AuthSession
    meeting?: AdminMeeting
    onSaved: () => void
}) {
    const formId = useId()
    const [open, setOpen] = useState(false)
    const [review, setReview] = useState<ScheduleMeetingRequest | null>(null)
    const [unchanged, setUnchanged] = useState(false)
    const [saving, setSaving] = useState(false)
    const pending = useRef<AbortController | null>(null)
    useEffect(() => () => pending.current?.abort(), [])
    const label = meeting ? MEETING_LABELS.edit : MEETING_LABELS.schedule
    const Icon = meeting ? Pencil : Plus

    function close(next: boolean) {
        if (pending.current) return
        setOpen(next)
        if (!next) {
            setReview(null)
            setUnchanged(false)
        }
    }

    function prepare(input: ScheduleMeetingRequest) {
        if (!meeting) {
            setReview(input)
            return
        }

        const changes = meetingUpdateBody(meeting, input)
        const empty = Object.keys(changes).length === 0
        setUnchanged(empty)
        if (!empty) setReview({ title: meeting.title, description: meeting.description, heldAt: meeting.heldAt, ...changes })
    }

    async function save() {
        if (!review || pending.current || !isValidSession(session)) return
        const controller = new AbortController()
        pending.current = controller
        setSaving(true)
        try {
            if (meeting) await updateMeeting(session, meeting, review, controller.signal)
            else await scheduleMeeting(session, review, controller.signal)
            if (controller.signal.aborted || !isValidSession(session)) return
            pending.current = null
            close(false)
            notify.success(meeting ? 'Meeting updated.' : 'Meeting scheduled.')
            onSaved()
        } catch (error) {
            if (!controller.signal.aborted) notify.error(error, meeting ? 'Unable to update the meeting.' : 'Unable to schedule the meeting.')
        } finally {
            pending.current = null
            if (!controller.signal.aborted) setSaving(false)
        }
    }

    return <>
        <Button variant={meeting ? 'outline' : 'primary'} primaryAction={!meeting} onClick={() => setOpen(true)}><Icon aria-hidden="true" />{label}</Button>
        <Dialog open={open} onOpenChange={close} title={review ? (meeting ? 'Review meeting changes' : 'Review meeting') : label} busy={saving}
            description={meeting ? 'Saving changes updates the Google Calendar event and notifies its guests.' : 'Schedule a two-hour Google Meet and invite all active accounts.'}
            footer={review ? <Button loading={saving} onClick={() => void save()}>{meeting ? 'Save changes' : label}</Button>
                : <Button type="submit" form={formId}>Review details</Button>}>
            {open && <MeetingForm id={formId} hidden={!!review} initial={meeting} onSubmit={prepare} />}
            {unchanged && <p className="field-error" role="alert">{MEETING_LABELS.changeRequired}</p>}
            {review && <div className="settings-form">
                <dl className="detail-list">
                    <div><dt>Meeting title</dt><dd>{review.title}</dd></div>
                    <div><dt>Scheduled for</dt><dd>{formatMeetingTime(review.heldAt)} WAT</dd></div>
                    {review.description && <div><dt>{COMMON_LABELS.description}</dt><dd className="cooperative-description">{review.description}</dd></div>}
                </dl>
                <div><Button variant="outline" disabled={saving} onClick={() => setReview(null)}>Edit details</Button></div>
            </div>}
        </Dialog>
    </>
}
