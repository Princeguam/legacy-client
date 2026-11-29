import {
    API_MESSAGES,
    API_PATHS,
    APP_CURRENCY,
    DUE_SORTS,
    MEMBER_MEETING_SORTS,
    PAYMENT_MESSAGES,
    PAYMENT_STATUS,
    PAYMENT_TYPE,
    SERVER_MEMBER_ROLE,
} from "@/constants/strings";
import type { AuthUser } from "@/types/Auth";
import type { ApiMeeting, MeetingListData, MeetingListQuery } from '@/types/meeting';
import type { MemberDueList, MemberDueQuery, SubmitDuePayment } from '@/types/obligation';
import { parseMeeting, parseMeetingList, parseMeetingOverview } from './meetingResponse';
import { assertDuePaymentSaved, parseMemberDueList } from './duesResponse';
import type { ProfileResponseData, UpdateProfileRequest } from "@/types/user";
import { ApiError, requestApi } from "./apiClient";
import { isApiUser, selectApiUser, toAuthUser } from "./apiUser";
import { NOTIFICATION_MAX_PAGE_SIZE, PAGE_SIZES } from "@/constants/values";
import type { DashboardGraph, DashboardRange } from "@/types/dashboard";
import { parseDashboardGraph } from "./dashboardResponse";
import { dashboardGraphSearch, dashboardStatsSearch } from "./dashboardRequest";
import type { NotificationListQuery, NotificationsResponseData } from "@/types/notification";
import {
    parseReadAcknowledgement,
    parseNotifications,
    requireNotificationId,
} from "./notificationResponse";
import type { ApiFeedback, CreateFeedbackRequest } from "@/types/feedback";
import { validateFeedback } from "@/lib/feedback";
import { parseCreatedFeedback } from "./feedbackResponse";
import { assertProfileSaved, profileBody } from "./profileRequest";
import type {
    ApiTransaction,
    CreateTransactionRequest,
    TransactionListData,
    TransactionListQuery,
    TransactionStats,
} from "@/types/transaction";
import { parseTransaction, parseTransactionList, parseTransactionStats } from "./transactionResponse";
import { transactionCreateBody, transactionSearch } from "./transactionRequest";
import { paymentQueryError, validAccountId, validPaymentDate, validPaymentYear } from "@/lib/transactions";
import type { UpdatePasswordRequest } from "@/types/settings";
import { PASSWORD_MESSAGES } from "@/constants/strings";
import { uploadDestination } from '@/lib/uploads';
import { FEEDBACK_IMAGE_MESSAGES } from '@/constants/strings';

function parseProfile(
    data: unknown,
    account: Pick<AuthUser, "id" | "role">,
): ProfileResponseData {
    if (!isApiUser(data) || data.isDeleted)
        throw new ApiError(API_MESSAGES.unavailable);
    if (
        String(data.id) !== String(account.id) ||
        toAuthUser(data).role !== account.role
    ) {
        throw new ApiError(API_MESSAGES.accountMismatch);
    }
    return selectApiUser(data);
}

function requireToken(accessToken: string) {
    if (!accessToken.trim()) throw new ApiError(API_MESSAGES.signInRequired);
}

export async function getDashboardStats(accessToken: string, year?: number, signal?: AbortSignal): Promise<TransactionStats> {
    requireToken(accessToken);
    return requestApi(`${API_PATHS.dashboard}/stats${dashboardStatsSearch(year)}`, { accessToken, signal }, parseTransactionStats);
}

export async function getDashboardGraph(accessToken: string, year: number, range: DashboardRange, signal?: AbortSignal): Promise<DashboardGraph> {
    requireToken(accessToken);
    return requestApi(`${API_PATHS.dashboard}/graph${dashboardGraphSearch(year, range)}`, { accessToken, signal }, data => parseDashboardGraph(data, year, range));
}

export async function getMeetings(accessToken: string, query: MeetingListQuery, signal?: AbortSignal): Promise<MeetingListData> {
    requireToken(accessToken);
    if (!validAccountId(query.page) || !Object.hasOwn(MEMBER_MEETING_SORTS, query.sort) ||
        (query.from && !validPaymentDate(query.from)) || (query.to && !validPaymentDate(query.to)) ||
        (query.from && query.to && query.from > query.to)) throw new ApiError(API_MESSAGES.unavailable);

    const { by, order } = MEMBER_MEETING_SORTS[query.sort];
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.meetings), by, order });
    if (query.search.trim()) params.set('search', query.search.trim());
    if (query.from) params.set('from', `${query.from}T00:00:00.000+01:00`);
    if (query.to) params.set('to', `${query.to}T23:59:59.999+01:00`);
    return requestApi(`${API_PATHS.meetings}/all?${params}`, { accessToken, signal }, data => parseMeetingList(data, query.page));
}

export async function getMeeting(accessToken: string, id: number, signal?: AbortSignal): Promise<ApiMeeting> {
    requireToken(accessToken);
    if (!validAccountId(id)) throw new ApiError(API_MESSAGES.unavailable);
    return requestApi(`${API_PATHS.meetings}/${id}`, { accessToken, signal }, data => {
        const meeting = parseMeeting(data);
        if (meeting.id !== id) throw new ApiError(API_MESSAGES.unavailable);
        return meeting;
    });
}

export async function getMeetingOverview(accessToken: string, signal?: AbortSignal): Promise<ApiMeeting | null> {
    requireToken(accessToken);
    return requestApi(`${API_PATHS.meetings}/overview`, { accessToken, signal }, parseMeetingOverview);
}

export async function getMemberDues(
    accessToken: string, account: Pick<AuthUser, 'id'>, query: MemberDueQuery, signal?: AbortSignal,
): Promise<MemberDueList> {
    requireToken(accessToken);
    if (!Number.isSafeInteger(query.page) || query.page < 1 || !Object.hasOwn(DUE_SORTS, query.sort) ||
        paymentQueryError(query) || (query.status && !Object.values(PAYMENT_STATUS).some(status => status === query.status))) {
        throw new ApiError(API_MESSAGES.unavailable);
    }
    const { by, order } = DUE_SORTS[query.sort];
    const params = new URLSearchParams({ page: String(query.page), count: String(PAGE_SIZES.obligations), by, order });
    if (query.search) params.set('search', query.search);
    if (query.status) params.set('status', query.status);
    if (query.from) params.set('from', `${query.from}T00:00:00.000+01:00`);
    if (query.to) params.set('to', `${query.to}T23:59:59.999+01:00`);
    return requestApi(`${API_PATHS.dues}/all?${params}`, { accessToken, signal }, data => parseMemberDueList(data, query.page, account));
}

export async function submitDuePayment(
    accessToken: string, account: Pick<AuthUser, 'id'>, input: SubmitDuePayment, signal?: AbortSignal,
): Promise<void> {
    requireToken(accessToken);
    const { due, bankAccountId, period, attachmentUrl } = input;
    if (!validAccountId(due.id) || !validAccountId(bankAccountId) || !validPaymentDate(`${period}-01`) || !uploadDestination(attachmentUrl)) {
        throw new ApiError(API_MESSAGES.unavailable);
    }
    const body = { bankAccountId, duesTypeId: due.id, period: `${period}-01T00:00:00.000Z`, attachmentUrl };
    return requestApi(API_PATHS.dues, { method: 'POST', accessToken, body, signal }, data => assertDuePaymentSaved(data, account, input));
}

/** Both roles change their own password; never persist or trim credentials. */
export async function updatePassword(
    accessToken: string,
    input: UpdatePasswordRequest,
    signal?: AbortSignal,
): Promise<null> {
    requireToken(accessToken);
    if (typeof input.oldPassword !== "string" || !input.oldPassword)
        throw new ApiError(PASSWORD_MESSAGES.currentRequired);
    if (typeof input.newPassword !== "string" || !input.newPassword)
        throw new ApiError(PASSWORD_MESSAGES.newRequired);
    if (input.oldPassword === input.newPassword)
        throw new ApiError(PASSWORD_MESSAGES.different);
    return requestApi(
        API_PATHS.password,
        {
            method: "PUT",
            accessToken,
            body: {
                oldPassword: input.oldPassword,
                newPassword: input.newPassword,
            },
            signal,
        },
        (data) => {
            if (data !== null) throw new ApiError(API_MESSAGES.unavailable);
            return null;
        },
    );
}

export async function getTransactions(
    accessToken: string,
    account: Pick<AuthUser, "id">,
    query: TransactionListQuery,
    signal?: AbortSignal,
): Promise<TransactionListData> {
    requireToken(accessToken);
    return requestApi(
        `${API_PATHS.transactions}/all?${transactionSearch(query)}`,
        { accessToken, signal },
        (data) => parseTransactionList(data, query.page, account),
    );
}

export async function getTransactionStats(accessToken: string, period?: string, signal?: AbortSignal): Promise<TransactionStats> {
    requireToken(accessToken);
    if (period && !validPaymentYear(period)) throw new ApiError(API_MESSAGES.unavailable);
    const query = period ? `?period=${period}` : '';
    return requestApi(`${API_PATHS.transactions}/stats${query}`, { accessToken, signal }, parseTransactionStats);
}

export async function getTransaction(
    accessToken: string,
    account: Pick<AuthUser, "id">,
    transactionId: number,
    signal?: AbortSignal,
): Promise<ApiTransaction> {
    requireToken(accessToken);
    if (!validAccountId(transactionId))
        throw new ApiError(PAYMENT_MESSAGES.wrongRecord);
    return requestApi(
        `${API_PATHS.transactions}/${transactionId}`,
        { accessToken, signal },
        (data) => {
            const record = parseTransaction(data, account);
            if (record.id !== transactionId)
                throw new ApiError(PAYMENT_MESSAGES.wrongRecord);
            return record;
        },
    );
}

/** Receipt upload must supply attachmentUrl before the member form can submit. */
export async function createTransaction(
    accessToken: string,
    account: Pick<AuthUser, "id">,
    input: CreateTransactionRequest,
    signal?: AbortSignal,
): Promise<ApiTransaction> {
    requireToken(accessToken);
    const body = transactionCreateBody(input) as CreateTransactionRequest;
    return requestApi(
        API_PATHS.transactions,
        { method: "POST", accessToken, body, signal },
        (data) => {
            const record = parseTransaction(data, account);
            if (
                record.amount !== body.amount ||
                record.bankAccountId !== body.bankAccountId ||
                record.currency !== APP_CURRENCY ||
                record.source !== SERVER_MEMBER_ROLE ||
                record.status !== PAYMENT_STATUS.pending ||
                record.type !== PAYMENT_TYPE.deposit ||
                record.period.slice(0, 7) !== body.period.slice(0, 7) ||
                record.attachmentUrl !== body.attachmentUrl
            )
                throw new ApiError(API_MESSAGES.unavailable);
            return record;
        },
    );
}

/** Shared feedback submission for signed-in members and administrators. */
export async function createFeedback(
    accessToken: string,
    account: Pick<AuthUser, "id" | "role">,
    input: CreateFeedbackRequest,
    signal?: AbortSignal,
): Promise<ApiFeedback> {
    requireToken(accessToken);
    const errors = validateFeedback(input);
    if (Object.keys(errors).length)
        throw new ApiError(Object.values(errors)[0]!);
    const images = input.images === undefined ? [] : input.images;
    if (!Array.isArray(images) || images.some(url => typeof url !== 'string' || !uploadDestination(url))) throw new ApiError(FEEDBACK_IMAGE_MESSAGES.unconfirmed);
    const body: CreateFeedbackRequest = {
        category: input.category,
        subject: input.subject.trim(),
        message: input.message.trim(),
        images: [...images],
    };
    return requestApi(
        API_PATHS.feedback,
        { method: "POST", accessToken, body, signal },
        (data) => parseCreatedFeedback(data, account, body.images),
    );
}

/** The backend's own-profile endpoint is shared by User and Admin accounts. */
export async function getProfile(
    accessToken: string,
    account: Pick<AuthUser, "id" | "role">,
    signal?: AbortSignal,
): Promise<ProfileResponseData> {
    requireToken(accessToken);
    return requestApi(API_PATHS.profile, { accessToken, signal }, (data) =>
        parseProfile(data, account),
    );
}

export async function updateProfile(
    accessToken: string,
    account: Pick<AuthUser, "id" | "role">,
    input: UpdateProfileRequest,
    signal?: AbortSignal,
): Promise<ProfileResponseData> {
    requireToken(accessToken);
    const body = profileBody(input);
    return requestApi(
        API_PATHS.profile,
        { method: "PUT", accessToken, body, signal },
        (data) => {
            const profile = parseProfile(data, account);
            assertProfileSaved(profile, body);
            return profile;
        },
    );
}

/** Both roles use their own account's notification router. */
export async function getUnreadNotifications(
    accessToken: string,
    accountId: string | number,
    page = 1,
    signal?: AbortSignal,
    pageSize: number = PAGE_SIZES.notifications,
): Promise<NotificationsResponseData> {
    return getNotifications(accessToken, accountId, { page, pageSize, unreadOnly: true }, signal);
}

export async function getNotifications(
    accessToken: string,
    accountId: string | number,
    input: NotificationListQuery,
    signal?: AbortSignal,
): Promise<NotificationsResponseData> {
    requireToken(accessToken);
    const { page, pageSize, unreadOnly, all } = input;
    if (!Number.isSafeInteger(page) || page < 1 || (all && page !== 1) ||
        !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > NOTIFICATION_MAX_PAGE_SIZE)
        throw new ApiError(API_MESSAGES.unavailable);
    const query = new URLSearchParams({
        page: String(page),
        count: String(pageSize),
        by: "created",
        order: "desc",
    });
    if (unreadOnly) query.set('unRead', 'true');
    if (all) query.set('all', 'true');
    return requestApi(
        `${API_PATHS.notifications}/all?${query}`,
        { accessToken, signal },
        (data) => parseNotifications(data, accountId, input),
    );
}

export async function markNotificationRead(
    accessToken: string,
    notificationId: number,
    signal?: AbortSignal,
): Promise<null> {
    requireToken(accessToken);
    requireNotificationId(notificationId);
    return requestApi(
        `${API_PATHS.notifications}/${notificationId}?isRead=true`,
        { method: "PUT", accessToken, signal },
        parseReadAcknowledgement,
    );
}

export async function markAllNotificationsRead(
    accessToken: string,
    signal?: AbortSignal,
): Promise<null> {
    requireToken(accessToken);
    return requestApi(
        `${API_PATHS.notifications}/all`,
        { method: "PUT", accessToken, signal },
        parseReadAcknowledgement,
    );
}
