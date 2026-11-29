import { API_MESSAGES, APP_CURRENCY } from "@/constants/strings";
import { isRecord } from "@/lib/is-record";
import type { DashboardGraph, DashboardRange } from "@/types/dashboard";
import { ApiError } from "./apiClient";
import { parseNonnegativeAmount } from "./transactionResponse";

export function parseDashboardGraph(
    value: unknown,
    year: number,
    range: DashboardRange,
): DashboardGraph {
    if (
        !isRecord(value) ||
        value.year !== year ||
        value.months !== range ||
        value.currency !== APP_CURRENCY ||
        value.unit !== "kobo" ||
        !Array.isArray(value.period) ||
        !value.period.length ||
        value.period.length > range ||
        !Array.isArray(value.series) ||
        !isRecord(value.summary)
    ) {
        throw new ApiError(API_MESSAGES.unavailable);
    }

    const deposits: unknown = value.series.find(
        (item) => isRecord(item) && item.key === "deposits",
    );
    if (
        !isRecord(deposits) ||
        !Array.isArray(deposits.data) ||
        deposits.data.length !== value.period.length ||
        value.from !== value.period[0] ||
        value.to !== value.period.at(-1)
    ) {
        throw new ApiError(API_MESSAGES.unavailable);
    }

    const amounts: unknown[] = deposits.data;
    let cumulative = 0n;
    let previousMonth = 0;
    const history = value.period.map((month: unknown, index) => {
        if (
            typeof month !== "string" ||
            !month.startsWith(`${year}-`) ||
            !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)
        ) {
            throw new ApiError(API_MESSAGES.unavailable);
        }
        const monthNumber = Number(month.slice(5));
        if (index > 0 && monthNumber !== previousMonth + 1)
            throw new ApiError(API_MESSAGES.unavailable);
        previousMonth = monthNumber;
        const amount = parseNonnegativeAmount(amounts[index]);
        cumulative += BigInt(amount);
        return { month, amount, cumulative: cumulative.toString() };
    });
    const yearTotal = parseNonnegativeAmount(value.summary.yearTotal);
    if (
        cumulative.toString() !==
            parseNonnegativeAmount(value.summary.periodTotal) ||
        BigInt(yearTotal) < cumulative
    ) {
        throw new ApiError(API_MESSAGES.unavailable);
    }

    return { history, yearTotal };
}
