import { API_MESSAGES, MEETING_ATTENDANCE_FILTERS } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { isRecord } from '@/lib/is-record'
import { googleMeetingUrl } from '@/lib/meetings'
import { validAccountId } from '@/lib/transactions'
import type { PaginatedApiData } from '@/types/api'
import type { AuthUser } from '@/types/Auth'
import type { AdminMeeting, AdminMeetingListData, ApiMeeting, AttendanceStatus, MeetingAttendance, MeetingAttendanceList, MeetingDetails, MeetingListData } from '@/types/meeting'
import { ApiError } from './apiClient'

const validInstant = (value: unknown): value is string =>
    typeof value === 'string' && Number.isFinite(Date.parse(value))

export function parseMeeting(value: unknown): ApiMeeting {
    if (!isRecord(value) || !validAccountId(value.id) || typeof value.title !== 'string' || !value.title.trim() ||
        !validInstant(value.heldAt) || (value.finializedAt !== null && !validInstant(value.finializedAt)) ||
        typeof value.meetingUrl !== 'string') throw new ApiError(API_MESSAGES.unavailable)

    return {
        id: value.id,
        title: value.title,
        heldAt: value.heldAt,
        finalizedAt: value.finializedAt,
        meetingUrl: googleMeetingUrl(value.meetingUrl),
    }
}

export function parseMeetingOverview(value: unknown): ApiMeeting | null {
    if (!isRecord(value)) throw new ApiError(API_MESSAGES.unavailable)
    if (value.meeting === null) return null
    if (!isRecord(value.meeting)) throw new ApiError(API_MESSAGES.unavailable)
    return parseMeeting({ ...value.meeting, finializedAt: null })
}

export function parseDashboardMeetings(value: unknown): ApiMeeting[] {
    if (!Array.isArray(value)) throw new ApiError(API_MESSAGES.unavailable)
    const meetings = value.map(parseMeeting)
    if (new Set(meetings.map(meeting => meeting.id)).size !== meetings.length) throw new ApiError(API_MESSAGES.unavailable)
    return meetings
}

export function parseMeetingDetails(value: unknown): MeetingDetails {
    if (!isRecord(value)) throw new ApiError(API_MESSAGES.unavailable)
    const meeting = parseMeeting(value)
    // The backend camel-cases Prisma's _count field to count.
    const count = isRecord(value.count) ? value.count.attendance : undefined
    if (value.count !== undefined && (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0))
        throw new ApiError(API_MESSAGES.unavailable)
    return { ...meeting, attendanceCount: typeof count === 'number' ? count : null }
}

export function parseAdminMeeting(value: unknown): AdminMeeting {
    if (!isRecord(value) || (value.description !== null && typeof value.description !== 'string'))
        throw new ApiError(API_MESSAGES.unavailable)
    return { ...parseMeetingDetails(value), description: value.description }
}

function parseMeetingPage<T extends { id: number }>(value: unknown, page: number, parse: (record: unknown) => T, all = false): PaginatedApiData<T> {
    const pageSize = PAGE_SIZES.meetings
    if (!isRecord(value) || value.page !== page || typeof value.totalItems !== 'number' ||
        !Number.isSafeInteger(value.totalItems) || value.totalItems < 0 || !Array.isArray(value.pageData)) {
        throw new ApiError(API_MESSAGES.unavailable)
    }

    const { totalItems } = value
    const totalPages = all ? 1 : Math.ceil(totalItems / pageSize)
    const count = all ? totalItems : Math.min(pageSize, Math.max(0, totalItems - (page - 1) * pageSize))
    if (value.totalPages !== totalPages || value.count !== count || value.pageData.length !== count) {
        throw new ApiError(API_MESSAGES.unavailable)
    }

    const pageData = value.pageData.map(parse)
    if (new Set(pageData.map(meeting => meeting.id)).size !== count) throw new ApiError(API_MESSAGES.unavailable)
    return { page, count, totalPages, totalItems, pageData }
}

export function parseMeetingList(value: unknown, page: number): MeetingListData {
    return parseMeetingPage(value, page, parseMeeting)
}

export function parseAdminMeetingList(value: unknown, page: number): AdminMeetingListData {
    return parseMeetingPage(value, page, parseAdminMeeting)
}

function parseAttendanceEntry(row: unknown): Omit<MeetingAttendance, 'userId' | 'memberName'> {
    if (!isRecord(row) || !validAccountId(row.id) ||
        typeof row.status !== 'string' || !row.status || !Object.hasOwn(MEETING_ATTENDANCE_FILTERS, row.status) ||
        (row.joinedAt !== null && !validInstant(row.joinedAt)) ||
        typeof row.joinCount !== 'number' || !Number.isSafeInteger(row.joinCount) || row.joinCount < 0)
        throw new ApiError(API_MESSAGES.unavailable)

    return { id: row.id, status: row.status as AttendanceStatus, joinedAt: row.joinedAt, joinCount: row.joinCount }
}

export function assertMeetingJoined(value: unknown, meetingId: number, accountId: AuthUser['id']): void {
    if (isRecord(value) && value.meetingId === meetingId && validAccountId(value.userId) && String(value.userId) === String(accountId)) {
        if (parseAttendanceEntry(value).joinCount > 0) return
    }
    throw new ApiError('The server did not confirm your meeting join.')
}

export function parseMeetingAttendanceList(value: unknown, meetingId: number, page: number, status: AttendanceStatus | '', all = false): MeetingAttendanceList {
    const data = parseMeetingPage(value, page, row => {
        if (!isRecord(row)) throw new ApiError(API_MESSAGES.unavailable)
        // The legacy handler at this URL returns attendance rows with a nested user.
        const entries = Array.isArray(row.attendance) ? row.attendance : null
        const member = entries ? row : row.user
        if (!isRecord(member) || !validAccountId(member.id) || typeof member.fullName !== 'string' || !member.fullName.trim())
            throw new ApiError(API_MESSAGES.unavailable)
        if (entries && entries.length !== 1) throw new ApiError('The server did not return one attendance record per member for this meeting.')
        if (!entries && row.userId !== member.id) throw new ApiError(API_MESSAGES.unavailable)
        if (!entries && row.meetingId !== meetingId) throw new ApiError('The server returned attendance for a different meeting.')
        const attendance = parseAttendanceEntry(entries ? entries[0] : row)
        if (status && attendance.status !== status) throw new ApiError('The server returned attendance outside the selected status.')
        return { ...attendance, userId: member.id, memberName: member.fullName }
    }, all)
    if (new Set(data.pageData.map(row => row.userId)).size !== data.count) throw new ApiError(API_MESSAGES.unavailable)
    return data
}
