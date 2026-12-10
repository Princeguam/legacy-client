import { API_MESSAGES, COOPERATIVE_TIME_ZONE_OFFSET, MEMBER_MEETING_SORTS } from '@/constants/strings'
import { COOPERATIVE_TITLE_MAX_LENGTH, PAGE_SIZES } from '@/constants/values'
import { validAccountId, validPaymentDate } from '@/lib/transactions'
import type { AdminMeeting, MeetingListQuery, ScheduleMeetingRequest } from '@/types/meeting'
import { ApiError } from './apiClient'

export function meetingListSearch(query: MeetingListQuery): URLSearchParams {
    const { page, search, from, to, sort } = query
    if (!validAccountId(page) || !Object.hasOwn(MEMBER_MEETING_SORTS, sort) ||
        (from && !validPaymentDate(from)) || (to && !validPaymentDate(to)) ||
        (from && to && from > to)) throw new ApiError(API_MESSAGES.unavailable)

    const { by, order } = MEMBER_MEETING_SORTS[sort]
    const params = new URLSearchParams({ page: String(page), count: String(PAGE_SIZES.meetings), by, order })
    if (search.trim()) params.set('search', search.trim())
    if (from) params.set('from', `${from}T00:00:00.000${COOPERATIVE_TIME_ZONE_OFFSET}`)
    if (to) params.set('to', `${to}T23:59:59.999${COOPERATIVE_TIME_ZONE_OFFSET}`)
    return params
}

export function meetingWriteBody(input: ScheduleMeetingRequest, previousTitle?: string): ScheduleMeetingRequest {
    const title = input.title.trim()
    const description = input.description?.trim() || null
    const start = Date.parse(input.heldAt)
    if (!title || (title.length > COOPERATIVE_TITLE_MAX_LENGTH && title !== previousTitle?.trim()) || !Number.isFinite(start))
        throw new ApiError(API_MESSAGES.unavailable)
    return { title, description, heldAt: new Date(start).toISOString() }
}

export function meetingUpdateBody(meeting: AdminMeeting, input: ScheduleMeetingRequest): Partial<ScheduleMeetingRequest> {
    const { title, description, heldAt } = meetingWriteBody(input, meeting.title)
    const body: Partial<ScheduleMeetingRequest> = {}
    if (title !== meeting.title.trim()) body.title = title
    if (description !== null && description !== meeting.description?.trim()) body.description = description
    if (Date.parse(heldAt) !== Date.parse(meeting.heldAt)) body.heldAt = heldAt
    return body
}
