import { useEffect, useRef, useState } from 'react'
import { MEETING_LABELS } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { AdminMeeting } from '@/types/meeting'
import { notify } from '@/lib/notify'
import { formatMeetingTime } from '@/lib/meetings'
import { deleteMeeting } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import { Button } from '@/components/shared/Button'
import { Dialog } from '@/components/shared/ui/dialog'

export function DeleteMeeting({ meeting, session, onDeleted }: {
    meeting: AdminMeeting
    session: AuthSession
    onDeleted: () => void
}) {
    const [open, setOpen] = useState(false)
    const [saving, setSaving] = useState(false)
    const pending = useRef<AbortController | null>(null)
    useEffect(() => () => pending.current?.abort(), [])

    async function confirm() {
        if (pending.current || !isValidSession(session)) return
        const controller = new AbortController()
        pending.current = controller
        setSaving(true)
        try {
            await deleteMeeting(session, meeting.id, controller.signal)
            if (controller.signal.aborted || !isValidSession(session)) return
            setOpen(false)
            notify.success('Meeting deleted.')
            onDeleted()
        } catch (error) {
            if (!controller.signal.aborted) notify.error(error, 'Unable to delete the meeting.')
        } finally {
            pending.current = null
            if (!controller.signal.aborted) setSaving(false)
        }
    }

    return <>
        <Button variant="danger" onClick={() => setOpen(true)}>{MEETING_LABELS.delete}<span className="sr-only"> for {meeting.title}</span></Button>
        <Dialog mobileSize="content" open={open} onOpenChange={next => { if (!pending.current) setOpen(next) }}
            title={MEETING_LABELS.delete} busy={saving}
            description="This deletes the meeting from LegacyWealth and removes its event from Google Calendar."
            footer={<Button variant="danger" loading={saving} onClick={() => void confirm()}>{MEETING_LABELS.delete}</Button>}>
            <p><strong>{meeting.title}</strong><br /><time dateTime={meeting.heldAt}>{formatMeetingTime(meeting.heldAt)} WAT</time></p>
        </Dialog>
    </>
}
