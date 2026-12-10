import { Badge } from '@/components/shared/ui/badge'
import type { ApiMeeting } from '@/types/meeting'

export function MeetingStatus({ meeting, now }: { meeting: ApiMeeting; now: number }) {
    if (meeting.finalizedAt) return <Badge tone="neutral">Finalized</Badge>
    return <Badge tone="info">{Date.parse(meeting.heldAt) > now ? 'Scheduled' : 'Awaiting finalization'}</Badge>
}
