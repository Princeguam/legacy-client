import { API_MESSAGES } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { isRecord } from '@/lib/is-record'
import { googleMeetingUrl } from '@/lib/meetings'
import { validAccountId } from '@/lib/transactions'
import type { ApiMeeting, MeetingListData } from '@/types/meeting'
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

export function parseMeetingList(value: unknown, page: number): MeetingListData {
    const pageSize = PAGE_SIZES.meetings
    if (!isRecord(value) || value.page !== page || typeof value.totalItems !== 'number' ||
        !Number.isSafeInteger(value.totalItems) || value.totalItems < 0 || !Array.isArray(value.pageData)) {
        throw new ApiError(API_MESSAGES.unavailable)
    }

    const { totalItems } = value
    const totalPages = Math.ceil(totalItems / pageSize)
    const count = Math.min(pageSize, Math.max(0, totalItems - (page - 1) * pageSize))
    if (value.totalPages !== totalPages || value.count !== count || value.pageData.length !== count) {
        throw new ApiError(API_MESSAGES.unavailable)
    }

    const pageData = value.pageData.map(parseMeeting)
    if (new Set(pageData.map(meeting => meeting.id)).size !== count) throw new ApiError(API_MESSAGES.unavailable)
    return { page, count, totalPages, totalItems, pageData }
}
