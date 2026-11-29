import type { MEMBER_MEETING_SORTS } from '@/constants/strings'
import type { PaginatedApiData } from './api'

export type ApiMeeting = {
    id: number
    title: string
    heldAt: string
    finalizedAt: string | null
    meetingUrl: string | null
}

export type MeetingListQuery = {
    page: number
    search: string
    from: string
    to: string
    sort: keyof typeof MEMBER_MEETING_SORTS
}

export type MeetingListData = PaginatedApiData<ApiMeeting>
