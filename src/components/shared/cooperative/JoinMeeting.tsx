import { useEffect, useId, useRef, useState } from 'react'
import { Video } from 'lucide-react'
import { MEETING_LABELS } from '@/constants/strings'
import { Button } from '@/components/shared/Button'
import { notify } from '@/lib/notify'
import { isValidSession } from '@/services/authService'
import { joinMeeting } from '@/services/userService'
import type { AuthSession } from '@/types/Auth'

export function JoinMeeting({ session, meetingId, meetingUrl, heldAt, now, label, onJoined }: {
    session: AuthSession
    meetingId: number
    meetingUrl: string
    heldAt: string
    now: number
    label: string
    onJoined: () => void
}) {
    const pending = useRef<AbortController | null>(null)
    const [joining, setJoining] = useState(false)
    const [ready, setReady] = useState(false)
    const hintId = useId()
    const start = Date.parse(heldAt)
    const beforeStart = now < start
    const showLink = ready && !beforeStart
    useEffect(() => () => {
        pending.current?.abort()
        pending.current = null
    }, [])

    async function join() {
        if (pending.current || Date.now() < start || !isValidSession(session)) return
        const controller = new AbortController()
        pending.current = controller
        setJoining(true)
        let tab: Window | null = null
        const cancel = () => controller.abort()
        window.addEventListener('pagehide', cancel, { once: true })
        controller.signal.addEventListener('abort', () => tab?.close(), { once: true })
        try {
            // Reserve the tab while the browser still has the click's user activation.
            tab = window.open('about:blank', '_blank')
            if (tab) tab.opener = null

            await joinMeeting(session, meetingId, controller.signal)
            if (controller.signal.aborted || !isValidSession(session)) return
            if (tab && !tab.closed) {
                tab.location.replace(meetingUrl)
                tab = null
            } else setReady(true)
            onJoined()
        } catch (error) {
            if (!controller.signal.aborted) notify.error(error, 'Unable to join the meeting.')
        } finally {
            window.removeEventListener('pagehide', cancel)
            tab?.close()
            if (pending.current === controller) {
                pending.current = null
                setJoining(false)
            }
        }
    }

    return <>
        {showLink ? <a className="action-link" href={meetingUrl} target="_blank" rel="noopener noreferrer" onClick={event => {
            if (Date.now() < start) event.preventDefault()
            else setReady(false)
        }}>
            <Video aria-hidden="true" />{MEETING_LABELS.meet}<span className="sr-only"> in a new tab</span>
        </a> : <Button primaryAction loading={joining} disabled={beforeStart} aria-describedby={beforeStart ? hintId : undefined} onClick={() => void join()}>
            <Video aria-hidden="true" />{label}<span className="sr-only"> in a new tab</span>
        </Button>}
        {beforeStart && <span id={hintId} className="type-label">Hang tight! The link will unlock automatically when the meeting starts.</span>}
        <span className="sr-only" role="status">{showLink ? 'Attendance recorded. Open Google Meet to continue.' : ''}</span>
    </>
}
