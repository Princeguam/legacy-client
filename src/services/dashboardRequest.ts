import { API_MESSAGES, DASHBOARD_RANGES } from '@/constants/strings'
import { DASHBOARD_MAX_YEAR, DASHBOARD_MIN_YEAR } from '@/constants/values'
import type { DashboardRange } from '@/types/dashboard'
import { ApiError } from './apiClient'

function requireDashboardYear(year: number) {
    if (!Number.isInteger(year) || year < DASHBOARD_MIN_YEAR || year > DASHBOARD_MAX_YEAR) {
        throw new ApiError(API_MESSAGES.unavailable)
    }
}

export function dashboardStatsSearch(year?: number): string {
    if (year === undefined) return ''
    requireDashboardYear(year)
    return `?period=${year}`
}

export function dashboardGraphSearch(year: number, range: DashboardRange): string {
    requireDashboardYear(year)
    if (!Object.hasOwn(DASHBOARD_RANGES, range)) throw new ApiError(API_MESSAGES.unavailable)
    return `?${new URLSearchParams({ year: String(year), month: String(range) })}`
}
