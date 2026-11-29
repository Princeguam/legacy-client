import { API_MESSAGES, APP_CURRENCY, PAYMENT_STATUS, PAYMENT_TYPE, SERVER_MEMBER_ROLE } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import { isRecord } from '@/lib/is-record'
import { validAccountId } from '@/lib/transactions'
import type { AuthUser } from '@/types/Auth'
import type { PaginatedApiData } from '@/types/api'
import type { AdminDue, AdminDueList, AdminDueQuery, CreateDueRequest, DueOption, DuePayment, MemberDueList, ObligationPaymentTotals, ObligationPaymentType, SubmitDuePayment } from '@/types/obligation'
import type { PaymentStatus, TransactionListData } from '@/types/transaction'
import { ApiError } from './apiClient'
import { parseNonnegativeAmount, parseTransaction, parseTransactionAmount, parseTransactionList } from './transactionResponse'

function validDate(value: unknown): value is string {
    return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

export function parseDueOption(value: unknown): DueOption {
    if (!isRecord(value) || !validAccountId(value.id) || typeof value.name !== 'string' || !value.name.trim() ||
        (value.description !== null && typeof value.description !== 'string') ||
        (value.dueDate !== null && !validDate(value.dueDate))) throw new ApiError(API_MESSAGES.unavailable)
    const amount = parseTransactionAmount(value.amount)
    if (BigInt(amount) <= 0n) throw new ApiError(API_MESSAGES.unavailable)
    return { id: value.id, name: value.name, amount, description: value.description, dueDate: value.dueDate }
}

export function parseDueOptions(value: unknown): DueOption[] {
    if (!Array.isArray(value)) throw new ApiError(API_MESSAGES.unavailable)
    const rows = value.map(entry => {
        if (!isRecord(entry) || entry.isActive !== true) throw new ApiError(API_MESSAGES.unavailable)
        return parseDueOption(entry)
    })
    if (new Set(rows.map(row => row.id)).size !== rows.length) throw new ApiError(API_MESSAGES.unavailable)
    return rows
}

function ownedPayments(value: unknown, account: Pick<AuthUser, 'id'>) {
    if (!Array.isArray(value)) throw new ApiError(API_MESSAGES.unavailable)
    return value.filter((row: unknown): row is Record<string, unknown> =>
        isRecord(row) && validAccountId(row.userId) && String(row.userId) === String(account.id))
}

function parseDuePayment(value: Record<string, unknown>): DuePayment {
    if (!validAccountId(value.id) || value.type !== PAYMENT_TYPE.dues || value.currency !== APP_CURRENCY ||
        !Object.values(PAYMENT_STATUS).some(status => status === value.status) || !validDate(value.period) ||
        (value.depositedAt !== null && !validDate(value.depositedAt)) ||
        (value.attachmentUrl !== null && typeof value.attachmentUrl !== 'string') ||
        (value.note !== null && typeof value.note !== 'string')) throw new ApiError(API_MESSAGES.unavailable)
    return {
        id: value.id,
        amount: parseTransactionAmount(value.amount),
        currency: value.currency,
        status: value.status as PaymentStatus,
        period: value.period,
        depositedAt: value.depositedAt,
        attachmentUrl: value.attachmentUrl,
        note: value.note,
    }
}

function parseDuePage<T extends DueOption>(value: unknown, page: number, parse: (row: unknown) => T): PaginatedApiData<T> {
    const pageSize = PAGE_SIZES.obligations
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
    const pageData = value.pageData.map(parse)
    if (new Set(pageData.map(due => due.id)).size !== pageData.length) throw new ApiError(API_MESSAGES.unavailable)
    return { page, count, totalPages, totalItems, pageData }
}

export function parseMemberDueList(value: unknown, page: number, account: Pick<AuthUser, 'id'>): MemberDueList {
    return parseDuePage(value, page, row => {
        if (!isRecord(row)) throw new ApiError(API_MESSAGES.unavailable)
        const payments = ownedPayments(row.payment, account).map(parseDuePayment)
        if (new Set(payments.map(payment => payment.id)).size !== payments.length) throw new ApiError(API_MESSAGES.unavailable)
        return { ...parseDueOption(row), payments }
    })
}

export function parseAdminDue(value: unknown, dueId?: number): AdminDue {
    if (!isRecord(value) || typeof value.isActive !== 'boolean' ||
        (dueId !== undefined && value.id !== dueId)) throw new ApiError(API_MESSAGES.unavailable)
    return { ...parseDueOption(value), isActive: value.isActive }
}

export function parseAdminDueList(value: unknown, query: AdminDueQuery): AdminDueList {
    return parseDuePage(value, query.page, row => {
        const due = parseAdminDue(row)
        if (due.isActive !== query.isActive) throw new ApiError(API_MESSAGES.unavailable)
        return due
    })
}

export function parseAdminDuePayments(value: unknown, dueId: number, page: number, status: PaymentStatus | ''): TransactionListData {
    if (!isRecord(value) || !Array.isArray(value.pageData) || value.pageData.some((row: unknown) =>
        !isRecord(row) || row.type !== PAYMENT_TYPE.dues || (status && row.status !== status) ||
        (Object.hasOwn(row, 'duesTypeId') && row.duesTypeId !== dueId))) throw new ApiError(API_MESSAGES.unavailable)
    return parseTransactionList(value, page)
}

export function parseCreatedDue(value: unknown, input: CreateDueRequest, account: Pick<AuthUser, 'id'>): AdminDue {
    if (!isRecord(value) || value.isActive !== true || !validAccountId(value.createdById) ||
        String(value.createdById) !== String(account.id)) throw new ApiError(API_MESSAGES.unavailable)
    const due = parseDueOption(value)
    if (due.name !== input.name || due.description !== input.description || due.amount !== input.amount ||
        !due.dueDate || Date.parse(due.dueDate) !== Date.parse(input.dueDate)) throw new ApiError(API_MESSAGES.unavailable)
    return { ...due, isActive: true }
}

export function parseObligationPaymentTotals(value: unknown, type: ObligationPaymentType): ObligationPaymentTotals {
    if (!isRecord(value) || value.page !== 1 || value.totalPages !== 1 || !Array.isArray(value.pageData) ||
        value.count !== value.pageData.length || value.totalItems !== value.count) throw new ApiError(API_MESSAGES.unavailable)
    const ids = new Set<number>()
    let confirmed = 0n
    let pending = 0n
    for (const row of value.pageData) {
        if (!isRecord(row) || !validAccountId(row.id) || ids.has(row.id) ||
            !Object.values(PAYMENT_TYPE).some(paymentType => paymentType === row.type)) throw new ApiError(API_MESSAGES.unavailable)
        ids.add(row.id)
        if (row.type !== type) continue
        if (row.currency !== APP_CURRENCY || (row.status !== PAYMENT_STATUS.confirmed && row.status !== PAYMENT_STATUS.pending)) {
            throw new ApiError(API_MESSAGES.unavailable)
        }
        const amount = BigInt(parseNonnegativeAmount(row.amount))
        if (row.status === PAYMENT_STATUS.confirmed) confirmed += amount
        else pending += amount
    }
    return { confirmed: confirmed.toString(), pending: pending.toString() }
}

export function assertDuePaymentSaved(value: unknown, account: Pick<AuthUser, 'id'>, input: SubmitDuePayment) {
    if (!isRecord(value) || parseDueOption(value).id !== input.due.id) throw new ApiError(API_MESSAGES.unavailable)
    const matches = ownedPayments(value.payments, account).filter(payment =>
        payment.status === PAYMENT_STATUS.pending && payment.type === PAYMENT_TYPE.dues &&
        payment.source === SERVER_MEMBER_ROLE && payment.currency === APP_CURRENCY &&
        payment.bankAccountId === input.bankAccountId && payment.attachmentUrl === input.attachmentUrl &&
        typeof payment.period === 'string' && payment.period.slice(0, 7) === input.period)
    if (matches.length !== 1 || parseTransaction(matches[0], account).amount !== input.due.amount) {
        throw new ApiError(API_MESSAGES.unavailable)
    }
}
