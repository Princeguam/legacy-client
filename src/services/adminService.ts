import { API_MESSAGES, API_PATHS, APP_CURRENCY, DUE_SORTS, FEEDBACK_MESSAGES, FEEDBACK_SORTS, MEETING_ATTENDANCE_FILTERS, MEETING_LABELS, MEMBER_MESSAGES, MEMBER_SORTS, PAYMENT_MESSAGES, PAYMENT_STATUS, PAYMENT_TYPE, USER_ROLES } from '@/constants/strings'
import { COOPERATIVE_TITLE_MAX_LENGTH, PAGE_SIZES, TRANSACTION_LIMITS } from '@/constants/values'
import type { AuthSession } from '@/types/Auth'
import type { DashboardGraph, DashboardRange } from '@/types/dashboard'
import type { AdminMeeting, AdminMeetingListData, ApiMeeting, FinalizeMeetingRequest, MeetingAttendanceList, MeetingAttendanceQuery, MeetingListQuery, ScheduleMeetingRequest } from '@/types/meeting'
import type { AdminDue, AdminDueList, AdminDueQuery, CreateDueRequest, ObligationPaymentTotals, ObligationPaymentType } from '@/types/obligation'
import { parseAdminMeeting, parseAdminMeetingList, parseDashboardMeetings, parseMeetingAttendanceList } from './meetingResponse'
import { meetingListSearch, meetingUpdateBody, meetingWriteBody } from './meetingRequest'
import { parseAdminDue, parseAdminDueList, parseAdminDuePayments, parseCreatedDue, parseObligationPaymentTotals } from './duesResponse'
import type { ApiFeedback, FeedbackListData, FeedbackListQuery } from '@/types/feedback'
import { ApiError, requestApi } from './apiClient'
import { isValidSession } from './authService'
import { parseFeedback, parseFeedbackList, requireFeedbackId } from './feedbackResponse'
import type { AdminCreateTransactionRequest, ApiTransaction, TransactionListData, TransactionListQuery, TransactionStats } from '@/types/transaction'
import { parseTransaction, parseTransactionAmount, parseTransactionList, parseTransactionStats } from './transactionResponse'
import { dashboardGraphSearch, dashboardStatsSearch } from './dashboardRequest'
import { parseDashboardGraph } from './dashboardResponse'
import { transactionCreateBody, transactionSearch, transactionStatsSearch } from './transactionRequest'
import { validAccountId, validPaymentDate } from '@/lib/transactions'
import { memberName } from '@/lib/members'
import type { ApiUser, CreateMemberRequest, MemberActivityRequest, MemberListData, MemberListQuery, MemberOption, MemberAdminRequest } from '@/types/user'
import { parseMember, parseMemberAccessChange, parseMemberList, parseMemberOptions } from './adminUserResponse'
import { assertProfileSaved, profileBody } from './profileRequest'
import { SERVER_MEMBER_ROLE } from '@/constants/strings'
import { BANK_ACCOUNT_MESSAGES, BANK_ACCOUNT_SORTS } from '@/constants/strings'
import type { BankAccount, BankAccountActivityRequest, BankAccountListData, BankAccountListQuery, CreateBankAccountRequest } from '@/types/bank-account'
import { parseBankAccount, parseBankAccountList } from './bankAccountResponse'
import { validateBankAccount } from '@/lib/bank-accounts'
import { MEMBER_ACCESS_MESSAGES } from '@/constants/strings'
import { BANK_ACCOUNT_ACTIVITY_MESSAGES } from '@/constants/strings'

function requireAdmin(session: AuthSession) {
    if (!isValidSession(session) || session.user.role !== USER_ROLES.admin) throw new ApiError(API_MESSAGES.signInRequired)
}

export async function getDashboardStats(session: AuthSession, year?: number, signal?: AbortSignal): Promise<TransactionStats> {
    requireAdmin(session)
    return requestApi(`${API_PATHS.adminDashboard}/stats${dashboardStatsSearch(year)}`, { accessToken: session.accessToken, signal }, parseTransactionStats)
}

export async function getDashboardGraph(session: AuthSession, year: number, range: DashboardRange, signal?: AbortSignal): Promise<DashboardGraph> {
    requireAdmin(session)
    return requestApi(`${API_PATHS.adminDashboard}/graph${dashboardGraphSearch(year, range)}`, { accessToken: session.accessToken, signal }, data => parseDashboardGraph(data, year, range))
}

export async function getDashboardMeetings(session: AuthSession, signal?: AbortSignal): Promise<ApiMeeting[]> {
    requireAdmin(session)
    return requestApi(`${API_PATHS.adminDashboard}/meeting`, { accessToken: session.accessToken, signal }, parseDashboardMeetings)
}

export async function getAdminMeetings(session: AuthSession, query: MeetingListQuery, signal?: AbortSignal): Promise<AdminMeetingListData> {
    requireAdmin(session)
    const params = meetingListSearch(query)
    return requestApi(`${API_PATHS.adminMeetings}/all?${params}`, { accessToken: session.accessToken, signal, cache: 'no-store' },
        data => parseAdminMeetingList(data, query.page))
}

export async function getAdminMeeting(session: AuthSession, meetingId: number, signal?: AbortSignal): Promise<AdminMeeting> {
    requireAdmin(session)
    if (!validAccountId(meetingId)) throw new ApiError(API_MESSAGES.unavailable)
    return requestApi(`${API_PATHS.adminMeetings}/${meetingId}`, { accessToken: session.accessToken, signal, cache: 'no-store' }, data => {
        const meeting = parseAdminMeeting(data)
        if (meeting.id !== meetingId) throw new ApiError(API_MESSAGES.unavailable)
        return meeting
    })
}

export async function getMeetingAttendance(session: AuthSession, meetingId: number, query: MeetingAttendanceQuery, signal?: AbortSignal): Promise<MeetingAttendanceList> {
    requireAdmin(session)
    if (!validAccountId(meetingId) || !Object.hasOwn(MEETING_ATTENDANCE_FILTERS, query.status))
        throw new ApiError(API_MESSAGES.unavailable)
    const { page, search, sort, status } = query
    const params = meetingListSearch({ page, search, sort, from: '', to: '' })
    if (status) params.set('status', status)
    return requestApi(`${API_PATHS.adminMeetings}/${meetingId}/attendance/all?${params}`, { accessToken: session.accessToken, signal, cache: 'no-store' },
        data => parseMeetingAttendanceList(data, meetingId, page, status))
}

export async function getMeetingFinalizationCandidates(session: AuthSession, meeting: AdminMeeting, signal?: AbortSignal): Promise<MemberOption[]> {
    requireAdmin(session)
    if (!validAccountId(meeting.id)) throw new ApiError(API_MESSAGES.unavailable)
    const options = { accessToken: session.accessToken, signal, cache: 'no-store' as const }
    const [members, attendance] = await Promise.all([
        requestApi(`${API_PATHS.adminUsers}/all?all=true&isActive=true&by=fullName&order=asc`, options, data => parseMemberList(data, 1, true)),
        requestApi(`${API_PATHS.adminMeetings}/${meeting.id}/attendance/all?all=true`, options,
            data => parseMeetingAttendanceList(data, meeting.id, 1, '', true)),
    ])
    const recorded = new Set(attendance.pageData.map(record => record.userId))
    const start = Date.parse(meeting.heldAt)
    return members.pageData
        .filter(user => user.isActive === true && !user.isDeleted && Date.parse(user.created) < start && !recorded.has(user.id))
        .map(user => ({ id: user.id, fullName: memberName(user), email: user.email, phoneNo: user.phoneNo }))
}

export async function finalizeMeeting(session: AuthSession, meetingId: number, input: FinalizeMeetingRequest, signal?: AbortSignal): Promise<AdminMeeting> {
    requireAdmin(session)
    if (!validAccountId(meetingId) || !input.excludedUserIds.every(validAccountId)) throw new ApiError(API_MESSAGES.unavailable)
    const body: FinalizeMeetingRequest = { excludedUserIds: [...new Set(input.excludedUserIds)] }
    if (input.chargeAmount !== undefined) {
        const amount = parseTransactionAmount(input.chargeAmount)
        if (BigInt(amount) <= 0n) throw new ApiError(API_MESSAGES.unavailable)
        body.chargeAmount = amount
    }
    return requestApi(`${API_PATHS.adminMeetings}/${meetingId}/attendance/finalize`, { method: 'PUT', accessToken: session.accessToken, body, signal }, data => {
        const meeting = parseAdminMeeting(data)
        if (meeting.id !== meetingId || meeting.finalizedAt === null) throw new ApiError('The server did not confirm meeting finalization.')
        return meeting
    })
}

export async function scheduleMeeting(session: AuthSession, input: ScheduleMeetingRequest, signal?: AbortSignal): Promise<AdminMeeting> {
    requireAdmin(session)
    const body = meetingWriteBody(input)
    return requestApi(API_PATHS.adminMeetings, { method: 'POST', accessToken: session.accessToken, body, signal }, data => {
        const meeting = parseAdminMeeting(data)
        if (meeting.title !== body.title || Date.parse(meeting.heldAt) !== Date.parse(body.heldAt) || meeting.finalizedAt !== null ||
            (body.description !== null && meeting.description !== body.description) || !meeting.meetingUrl)
            throw new ApiError('The server did not confirm the scheduled meeting.')
        return meeting
    })
}

export async function updateMeeting(session: AuthSession, meeting: AdminMeeting, input: ScheduleMeetingRequest, signal?: AbortSignal): Promise<AdminMeeting> {
    requireAdmin(session)
    if (!validAccountId(meeting.id)) throw new ApiError(API_MESSAGES.unavailable)
    const body = meetingUpdateBody(meeting, input)
    if (!Object.keys(body).length) throw new ApiError(MEETING_LABELS.changeRequired)

    return requestApi(`${API_PATHS.adminMeetings}/${meeting.id}`, { method: 'PUT', accessToken: session.accessToken, body, signal }, data => {
        const updated = parseAdminMeeting(data)
        if (updated.id !== meeting.id || (body.title !== undefined && updated.title !== body.title) ||
            (body.description !== undefined && updated.description !== body.description) ||
            (body.heldAt !== undefined && Date.parse(updated.heldAt) !== Date.parse(body.heldAt)))
            throw new ApiError('The server did not confirm the meeting changes.')
        return updated
    })
}

export async function deleteMeeting(session: AuthSession, meetingId: number, signal?: AbortSignal): Promise<void> {
    requireAdmin(session)
    if (!validAccountId(meetingId)) throw new ApiError(API_MESSAGES.unavailable)
    return requestApi(`${API_PATHS.adminMeetings}/${meetingId}`, { method: 'DELETE', accessToken: session.accessToken, signal }, data => {
        if (data !== null) throw new ApiError('The server did not confirm deletion of the meeting.')
    })
}

export async function getAdminDues(session: AuthSession, query: AdminDueQuery, signal?: AbortSignal): Promise<AdminDueList> {
    requireAdmin(session)
    if (!Number.isSafeInteger(query.page) || query.page < 1 || !Object.hasOwn(DUE_SORTS, query.sort) ||
        typeof query.isActive !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const { by, order } = DUE_SORTS[query.sort]
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.obligations), by, order, isActive: String(query.isActive) })
    if (query.search.trim()) params.set('search', query.search.trim())
    return requestApi(`${API_PATHS.adminDues}?${params}`, { accessToken: session.accessToken, signal }, data => parseAdminDueList(data, query))
}

export async function getAdminDue(session: AuthSession, dueId: number, signal?: AbortSignal): Promise<AdminDue> {
    requireAdmin(session)
    if (!validAccountId(dueId)) throw new ApiError(API_MESSAGES.unavailable)
    return requestApi(`${API_PATHS.adminDues}/${dueId}`, { accessToken: session.accessToken, signal }, data => parseAdminDue(data, dueId))
}

export async function getAdminDuePayments(session: AuthSession, dueId: number, query: Pick<TransactionListQuery, 'page' | 'status'>, signal?: AbortSignal): Promise<TransactionListData> {
    requireAdmin(session)
    if (!validAccountId(dueId)) throw new ApiError(API_MESSAGES.unavailable)
    const params = transactionSearch({ ...query, sort: 'newest', search: '', from: '', to: '' })
    return requestApi(`${API_PATHS.adminDues}/${dueId}/payments?${params}`, { accessToken: session.accessToken, signal },
        data => parseAdminDuePayments(data, dueId, query.page, query.status))
}

export async function createDue(session: AuthSession, input: CreateDueRequest, signal?: AbortSignal): Promise<AdminDue> {
    requireAdmin(session)
    const name = input.name.trim()
    const description = input.description.trim()
    const amount = parseTransactionAmount(input.amount)
    if (!name || name.length > COOPERATIVE_TITLE_MAX_LENGTH || !description || description.length > TRANSACTION_LIMITS.notes ||
        BigInt(amount) <= 0n || !validPaymentDate(input.dueDate)) throw new ApiError(API_MESSAGES.unavailable)
    const body = { name, description, amount, dueDate: input.dueDate }
    return requestApi(API_PATHS.adminDues, { method: 'POST', accessToken: session.accessToken, body, signal },
        data => parseCreatedDue(data, body, session.user))
}

export async function getObligationPaymentTotals(session: AuthSession, type: ObligationPaymentType, signal?: AbortSignal): Promise<ObligationPaymentTotals> {
    requireAdmin(session)
    const params = new URLSearchParams({
        all: 'true',
        type,
        // The current server matches transaction types through search.
        search: type,
        status: `${PAYMENT_STATUS.confirmed},${PAYMENT_STATUS.pending}`,
    })
    return requestApi(`${API_PATHS.adminTransactions}/all?${params}`, { accessToken: session.accessToken, signal },
        data => parseObligationPaymentTotals(data, type))
}

export async function getMemberOptions(session: AuthSession, signal?: AbortSignal): Promise<MemberOption[]> {
    requireAdmin(session)
    return requestApi(API_PATHS.memberOptions, { accessToken: session.accessToken, signal }, parseMemberOptions)
}

export async function getBankAccounts(session: AuthSession, query: BankAccountListQuery, signal?: AbortSignal): Promise<BankAccountListData> {
    requireAdmin(session)
    if (!Number.isSafeInteger(query.page) || query.page < 1 || !Object.hasOwn(BANK_ACCOUNT_SORTS, query.sort) || typeof query.isActive !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const { by, order } = BANK_ACCOUNT_SORTS[query.sort]
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.bankAccounts), by, order, isActive: String(query.isActive) })
    return requestApi(`${API_PATHS.adminBankAccounts}/all?${params}`, { accessToken: session.accessToken, signal }, data => parseBankAccountList(data, query.page, query.isActive))
}

export async function createBankAccount(session: AuthSession, input: CreateBankAccountRequest, signal?: AbortSignal): Promise<BankAccount> {
    requireAdmin(session)
    const errors = validateBankAccount(input)
    if (Object.keys(errors).length) throw new ApiError(Object.values(errors)[0]!)
    const body: CreateBankAccountRequest = { bankName: input.bankName.trim(), accountName: input.accountName.trim(), accountNumber: input.accountNumber.trim() }
    return requestApi(API_PATHS.adminBankAccounts, { method: 'POST', accessToken: session.accessToken, body, signal }, data => {
        const bank = parseBankAccount(data)
        if (!bank.isActive || bank.bankName !== body.bankName || bank.accountName !== body.accountName || bank.accountNumber !== body.accountNumber) throw new ApiError(BANK_ACCOUNT_MESSAGES.unconfirmed)
        return bank
    })
}

export async function setBankAccountActivity(session: AuthSession, bankId: number, isActive: boolean, signal?: AbortSignal): Promise<BankAccount> {
    requireAdmin(session)
    if (!validAccountId(bankId) || typeof isActive !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const body: BankAccountActivityRequest = { isActive }
    return requestApi(`${API_PATHS.adminBankAccounts}/${bankId}`, { method: 'PUT', accessToken: session.accessToken, body, signal }, data => {
        const bank = parseBankAccount(data)
        if (bank.id !== bankId || bank.isActive !== isActive) throw new ApiError(BANK_ACCOUNT_ACTIVITY_MESSAGES.unconfirmed)
        return bank
    })
}

function memberPath(memberId: number): string {
    if (!validAccountId(memberId)) throw new ApiError(MEMBER_MESSAGES.wrongRecord)
    return `${API_PATHS.adminUsers}/${memberId}`
}

export async function getMembers(session: AuthSession, query: MemberListQuery, signal?: AbortSignal): Promise<MemberListData> {
    requireAdmin(session)
    if (!Number.isSafeInteger(query.page) || query.page < 1 || !Object.hasOwn(MEMBER_SORTS, query.sort) || typeof query.search !== 'string' || typeof query.isActive !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const { by, order } = MEMBER_SORTS[query.sort]
    // Missing isActive currently means false on the server; always send an explicit filter.
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.members), by, order, isActive: String(query.isActive) })
    if (query.search.trim()) params.set('search', query.search.trim())
    return requestApi(`${API_PATHS.adminUsers}/all?${params}`, { accessToken: session.accessToken, signal }, data => parseMemberList(data, query.page))
}

export async function getMember(session: AuthSession, memberId: number, signal?: AbortSignal): Promise<ApiUser> {
    requireAdmin(session)
    return requestApi(memberPath(memberId), { accessToken: session.accessToken, signal }, data => parseMember(data, memberId))
}

export async function setMemberActivity(session: AuthSession, memberId: number, isActive: boolean, signal?: AbortSignal): Promise<ApiUser> {
    requireAdmin(session)
    const path = memberPath(memberId)
    if (String(memberId) === String(session.user.id)) throw new ApiError(MEMBER_ACCESS_MESSAGES.self)
    if (typeof isActive !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const body: MemberActivityRequest = { isActive }
    return requestApi(`${path}/deactivate`, { method: 'PUT', accessToken: session.accessToken, body, signal }, data => parseMemberAccessChange(data, memberId, isActive ? 'enable' : 'disable'))
}

export async function setMemberAdmin(session: AuthSession, memberId: number, isAdmin: boolean, signal?: AbortSignal): Promise<ApiUser> {
    requireAdmin(session)
    const path = memberPath(memberId)
    if (String(memberId) === String(session.user.id)) throw new ApiError(MEMBER_ACCESS_MESSAGES.self)
    if (typeof isAdmin !== 'boolean') throw new ApiError(API_MESSAGES.unavailable)
    const body: MemberAdminRequest = { isAdmin }
    return requestApi(`${path}/admin`, { method: 'PUT', accessToken: session.accessToken, body, signal }, data => parseMemberAccessChange(data, memberId, isAdmin ? 'promote' : 'demote'))
}

export async function createMember(session: AuthSession, input: CreateMemberRequest, signal?: AbortSignal): Promise<ApiUser> {
    requireAdmin(session)
    const body = profileBody(input)
    return requestApi(API_PATHS.adminUsers, { method: 'POST', accessToken: session.accessToken, body, signal }, data => {
        const user = parseMember(data)
        if (user.role !== SERVER_MEMBER_ROLE || user.isDeleted || String(user.id) === String(session.user.id)) throw new ApiError(API_MESSAGES.unavailable)
        assertProfileSaved(user, body)
        return user
    })
}

export async function getMemberTransactions(session: AuthSession, memberId: number, query: TransactionListQuery, signal?: AbortSignal): Promise<TransactionListData> {
    requireAdmin(session)
    return requestApi(`${memberPath(memberId)}/transaction/all?${transactionSearch(query)}`, { accessToken: session.accessToken, signal }, data => parseTransactionList(data, query.page, { id: memberId }))
}

export async function getMemberTransaction(session: AuthSession, memberId: number, id: number, signal?: AbortSignal): Promise<ApiTransaction> {
    requireAdmin(session)
    if (!validAccountId(id)) throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
    return requestApi(`${memberPath(memberId)}/transaction/${id}`, { accessToken: session.accessToken, signal }, data => {
        const record = parseTransaction(data, { id: memberId })
        if (record.id !== id) throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
        return record
    })
}

export async function getTransactions(session: AuthSession, query: TransactionListQuery, signal?: AbortSignal): Promise<TransactionListData> {
    requireAdmin(session)
    return requestApi(`${API_PATHS.adminTransactions}/all?${transactionSearch(query)}`, { accessToken: session.accessToken, signal }, data => parseTransactionList(data, query.page))
}

export async function getTransactionStats(session: AuthSession, period?: string, signal?: AbortSignal): Promise<TransactionStats> {
    requireAdmin(session)
    return requestApi(`${API_PATHS.adminTransactions}/stats${transactionStatsSearch(period)}`, { accessToken: session.accessToken, signal }, parseTransactionStats)
}

export async function getTransaction(session: AuthSession, id: number, signal?: AbortSignal): Promise<ApiTransaction> {
    requireAdmin(session)
    if (!validAccountId(id)) throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
    return requestApi(`${API_PATHS.adminTransactions}/${id}`, { accessToken: session.accessToken, signal }, data => {
        const record = parseTransaction(data)
        if (record.id !== id) throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
        return record
    })
}

export async function createTransaction(session: AuthSession, input: AdminCreateTransactionRequest, signal?: AbortSignal): Promise<ApiTransaction> {
    requireAdmin(session)
    const body = transactionCreateBody(input, true) as AdminCreateTransactionRequest
    return requestApi(API_PATHS.adminTransactions, { method: 'POST', accessToken: session.accessToken, body, signal }, data => {
        const record = parseTransaction(data)
        if (record.userId !== body.memberId || record.amount !== body.amount || record.bankAccountId !== body.bankAccountId || record.currency !== APP_CURRENCY || record.source !== USER_ROLES.admin || (body.attachmentUrl !== undefined && record.attachmentUrl !== body.attachmentUrl) || record.period.slice(0, 7) !== body.period.slice(0, 7) || record.status !== PAYMENT_STATUS.confirmed || record.type !== PAYMENT_TYPE.deposit || record.reviewedById !== Number(session.user.id) || !record.reviewedAt) throw new ApiError(API_MESSAGES.unavailable)
        return record
    })
}

export async function reviewTransaction(session: AuthSession, record: ApiTransaction, accepted: boolean, signal?: AbortSignal): Promise<ApiTransaction> {
    return reviewPayment(session, record, accepted, signal)
}

export async function reviewMemberTransaction(session: AuthSession, memberId: number, record: ApiTransaction, accepted: boolean, signal?: AbortSignal): Promise<ApiTransaction> {
    requireAdmin(session)
    memberPath(memberId)
    if (record.userId !== memberId) throw new ApiError(PAYMENT_MESSAGES.wrongAccount)
    return reviewPayment(session, record, accepted, signal, { memberId })
}

export async function reviewDuePayment(session: AuthSession, dueId: number, record: ApiTransaction, accepted: boolean, signal?: AbortSignal): Promise<ApiTransaction> {
    if (!validAccountId(dueId) || record.type !== PAYMENT_TYPE.dues) throw new ApiError(PAYMENT_MESSAGES.wrongRecord)
    return reviewPayment(session, record, accepted, signal, { dueId })
}

type ReviewPaymentScope = { memberId: number; dueId?: never } | { dueId: number; memberId?: never }

async function reviewPayment(session: AuthSession, record: ApiTransaction, accepted: boolean, signal?: AbortSignal, scope?: ReviewPaymentScope): Promise<ApiTransaction> {
    requireAdmin(session)
    if (typeof accepted !== 'boolean') throw new ApiError(PAYMENT_MESSAGES.reviewFailed)
    if (!validAccountId(record.id) || record.status !== PAYMENT_STATUS.pending) throw new ApiError('Only pending payments can be reviewed.')
    const memberId = scope?.memberId
    const dueId = scope?.dueId
    // Recheck on every confirmation, including after an uncertain failed write.
    const current = memberId === undefined ? await getTransaction(session, record.id, signal) : await getMemberTransaction(session, memberId, record.id, signal)
    if (current.status !== PAYMENT_STATUS.pending || (dueId !== undefined && current.reviewedById !== null) || current.userId !== record.userId || current.type !== record.type || current.amount !== record.amount || current.currency !== record.currency || current.bankAccountId !== record.bankAccountId || current.period !== record.period || current.attachmentUrl !== record.attachmentUrl) throw new ApiError('This payment has changed. Close and reopen its details before reviewing it.')
    const path = dueId !== undefined ? `${API_PATHS.adminDues}/${dueId}/payment/${record.id}`
        : memberId === undefined ? `${API_PATHS.adminTransactions}/${record.id}` : `${memberPath(memberId)}/transaction/${record.id}`
    return requestApi(path, { method: 'PUT', accessToken: session.accessToken, body: { isAccepted: accepted }, signal }, data => {
        const result = parseTransaction(data, memberId === undefined ? undefined : { id: memberId })
        if (result.id !== record.id || result.userId !== record.userId || result.type !== record.type || result.amount !== record.amount || result.currency !== record.currency || result.bankAccountId !== record.bankAccountId || result.period !== record.period || result.attachmentUrl !== record.attachmentUrl || result.status !== (accepted ? PAYMENT_STATUS.confirmed : PAYMENT_STATUS.rejected) || result.reviewedById !== Number(session.user.id) || !result.reviewedAt) throw new ApiError(PAYMENT_MESSAGES.reviewFailed)
        return result
    })
}

export async function getFeedbacks(session: AuthSession, query: FeedbackListQuery, signal?: AbortSignal): Promise<FeedbackListData> {
    requireAdmin(session)
    if (!Number.isSafeInteger(query.page) || query.page < 1 || !Object.hasOwn(FEEDBACK_SORTS, query.sort)) throw new ApiError(API_MESSAGES.unavailable)
    const { by, order } = FEEDBACK_SORTS[query.sort]
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.feedback), by, order })
    return requestApi(`${API_PATHS.adminFeedback}/all?${params}`, { accessToken: session.accessToken, signal }, data => parseFeedbackList(data, query.page))
}

export async function getFeedback(session: AuthSession, feedbackId: number, signal?: AbortSignal): Promise<ApiFeedback> {
    requireAdmin(session)
    requireFeedbackId(feedbackId)
    return requestApi(`${API_PATHS.adminFeedback}/${feedbackId}`, { accessToken: session.accessToken, signal }, data => {
        const feedback = parseFeedback(data)
        if (feedback.id !== feedbackId) throw new ApiError(FEEDBACK_MESSAGES.wrongFeedback)
        return feedback
    })
}
