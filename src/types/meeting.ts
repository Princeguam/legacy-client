import type { MEETING_ATTENDANCE_FILTERS, MEMBER_MEETING_SORTS } from '@/constants/strings'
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

export type MeetingDetails = ApiMeeting & {
    attendanceCount: number | null
}

export type AdminMeeting = MeetingDetails & {
    description: string | null
}

export type AdminMeetingListData = PaginatedApiData<AdminMeeting>

export type AttendanceStatus = Exclude<keyof typeof MEETING_ATTENDANCE_FILTERS, ''>

export type MeetingAttendanceQuery = Pick<MeetingListQuery, 'page' | 'search'> & {
    status: AttendanceStatus | ''
    sort: 'newest' | 'oldest'
}

export type MeetingAttendance = {
    id: number
    userId: number
    memberName: string
    status: AttendanceStatus
    joinedAt: string | null
    joinCount: number
}

export type MeetingAttendanceList = PaginatedApiData<MeetingAttendance>

export type ScheduleMeetingRequest = {
    title: string
    description: string | null
    heldAt: string
}

export type FinalizeMeetingRequest = {
    chargeAmount?: string
    excludedUserIds: number[]
}
