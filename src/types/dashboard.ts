import type { DASHBOARD_RANGES } from '@/constants/strings'

export type DashboardRange = keyof typeof DASHBOARD_RANGES
export type DashboardChartMonth = { month: string; amount: string; cumulative: string }
export type DashboardGraph = { history: DashboardChartMonth[]; yearTotal: string }

