import { useState } from 'react'
import type { FormEvent } from 'react'
import { COMMON_LABELS, COOPERATIVE_TIME_ZONE, COOPERATIVE_TIME_ZONE_OFFSET } from '@/constants/strings'
import { COOPERATIVE_TITLE_MAX_LENGTH } from '@/constants/values'
import type { ScheduleMeetingRequest } from '@/types/meeting'
import { validPaymentDate } from '@/lib/transactions'
import { FormField } from '@/components/shared/form-field/form-field'
import { DateInput } from '@/components/shared/ui/date-input'
import { Input } from '@/components/shared/ui/input'
import { Textarea } from '@/components/shared/ui/textarea'

const meetingFields = new Intl.DateTimeFormat('en-GB', {
    timeZone: COOPERATIVE_TIME_ZONE, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})

export function MeetingForm({ id, hidden, initial, onSubmit }: {
    id: string
    hidden?: boolean
    initial?: ScheduleMeetingRequest
    onSubmit: (input: ScheduleMeetingRequest) => void
}) {
    const [error, setError] = useState<{ field: string; message: string } | null>(null)
    const parts = initial ? Object.fromEntries(meetingFields.formatToParts(new Date(initial.heldAt)).map(part => [part.type, part.value])) : null
    const initialDate = parts ? `${parts.year}-${parts.month}-${parts.day}` : undefined
    const initialTime = parts ? `${parts.hour}:${parts.minute}` : undefined

    function prepare(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const values = new FormData(event.currentTarget)
        const title = String(values.get('title') ?? '').trim()
        const date = String(values.get('date') ?? '')
        const time = String(values.get('time') ?? '')
        if (!title) { setError({ field: 'title', message: 'Enter a meeting title.' }); return }
        if (title.length > COOPERATIVE_TITLE_MAX_LENGTH && title !== initial?.title.trim()) {
            setError({ field: 'title', message: `Use ${COOPERATIVE_TITLE_MAX_LENGTH} characters or fewer for the meeting title.` })
            return
        }
        if (!validPaymentDate(date)) { setError({ field: 'date', message: 'Choose a valid meeting date.' }); return }
        if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
            setError({ field: 'time', message: 'Choose a valid start time.' })
            return
        }
        setError(null)
        onSubmit({
            title,
            description: String(values.get('description') ?? '').trim() || null,
            heldAt: initial && date === initialDate && time === initialTime
                ? initial.heldAt
                : new Date(`${date}T${time}:00${COOPERATIVE_TIME_ZONE_OFFSET}`).toISOString(),
        })
    }

    return <form id={id} hidden={hidden} className="settings-form cooperative-form" onSubmit={prepare}>
        <FormField label="Meeting title" error={error?.field === 'title' ? error.message : undefined}>
            {bindings => <Input {...bindings} name="title" maxLength={COOPERATIVE_TITLE_MAX_LENGTH} defaultValue={initial?.title} required />}
        </FormField>
        <div className="form-grid">
            <FormField label="Meeting date" error={error?.field === 'date' ? error.message : undefined}>
                {bindings => <DateInput {...bindings} name="date" defaultValue={initialDate} required />}
            </FormField>
            <FormField label="Start time (WAT)" error={error?.field === 'time' ? error.message : undefined}>
                {bindings => <Input {...bindings} type="time" name="time" defaultValue={initialTime} required />}
            </FormField>
        </div>
        <FormField label={COMMON_LABELS.description} hint={initial?.description ? 'Leave this blank to keep the current description.' : undefined}>
            {bindings => <Textarea {...bindings} name="description" defaultValue={initial?.description ?? undefined} />}
        </FormField>
    </form>
}
