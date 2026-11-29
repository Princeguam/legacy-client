import type { DUE_SORTS, PAYMENT_TYPE } from '@/constants/strings'
import type { PaginatedApiData } from './api'
import type { ApiTransaction, TransactionListQuery } from './transaction'

export type DueOption = {
    id: number
    name: string
    amount: string
    description: string | null
    dueDate: string | null
}

export type DuePayment = Pick<ApiTransaction, 'id' | 'amount' | 'currency' | 'status' | 'period' | 'depositedAt' | 'attachmentUrl' | 'note'>

export type MemberDue = DueOption & { payments: DuePayment[] }
export type MemberDueList = PaginatedApiData<MemberDue>
export type MemberDueQuery = Omit<TransactionListQuery, 'sort' | 'period'> & { sort: keyof typeof DUE_SORTS }

export type AdminDue = DueOption & { isActive: boolean }
export type AdminDueList = PaginatedApiData<AdminDue>
export type AdminDueQuery = Pick<MemberDueQuery, 'page' | 'search' | 'sort'> & { isActive: boolean }
export type CreateDueRequest = { name: string; description: string; amount: string; dueDate: string }
export type ObligationPaymentType = typeof PAYMENT_TYPE.dues | typeof PAYMENT_TYPE.finePayment
export type ObligationPaymentTotals = { confirmed: string; pending: string }

export type SubmitDuePayment = {
    due: DueOption
    bankAccountId: number
    period: string
    attachmentUrl: string
}

