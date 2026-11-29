import { APP_LOCALE, PAGE_PATHS, USER_ROLES } from "@/constants/strings";
import type { UserRole } from "@/types/Auth";
import type { ApiNotification } from '@/types/notification';

export function formatNotificationDate(created: string) {
    return new Intl.DateTimeFormat(APP_LOCALE, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date(created));
}

const relativeTime = new Intl.RelativeTimeFormat(APP_LOCALE, { numeric: 'auto', style: 'short' });

export function formatNotificationAge(created: string, now: number): string {
    const minutes = Math.floor((now - Date.parse(created)) / 60_000);
    if (minutes < 0 || minutes >= 7 * 24 * 60) return formatNotificationDate(created);
    if (minutes < 1) return relativeTime.format(0, 'second');
    if (minutes < 60) return relativeTime.format(-minutes, 'minute');
    if (minutes < 24 * 60) return relativeTime.format(-Math.floor(minutes / 60), 'hour');
    return relativeTime.format(-Math.floor(minutes / (24 * 60)), 'day');
}

export function prioritizeNotificationHistory(items: ApiNotification[], acknowledged: ReadonlyMap<number, ApiNotification>) {
    const byId = new Map(acknowledged);
    for (const item of items) if (item.readAt !== null || !byId.has(item.id)) byId.set(item.id, item);
    return [...byId.values()].sort((a, b) => Number(a.readAt !== null) - Number(b.readAt !== null) ||
        Date.parse(b.created) - Date.parse(a.created) || b.id - a.id);
}

/** Backend links may only navigate to implemented routes in this account's workspace. */
export function notificationDestination(
    link: string | null,
    basePath: string,
    role: UserRole,
): string | null {
    if (
        !link?.startsWith("/") ||
        link.startsWith("//") ||
        link.includes("\\") ||
        Array.from(link).some((character) => character.charCodeAt(0) < 32)
    )
        return null;
    const url = new URL(link, "https://notification.local");
    let path = url.pathname;
    if (path.startsWith(basePath + "/")) path = path.slice(basePath.length);
    else if (
        path.startsWith("/user/") ||
        path.startsWith("/admin/") ||
        path.startsWith("/preview/")
    )
        return null;
    const allowed: string[] = [
        PAGE_PATHS.home,
        PAGE_PATHS.transactions,
        PAGE_PATHS.portfolio,
        PAGE_PATHS.profile,
        PAGE_PATHS.settings,
        PAGE_PATHS.feedback,
    ];
    allowed.push(PAGE_PATHS.addTransaction);
    if (role === USER_ROLES.admin)
        allowed.push(PAGE_PATHS.members, PAGE_PATHS.bankAccounts);
    const target = path.slice(1);
    if (
        !allowed.includes(target) &&
        !(
            role === USER_ROLES.admin &&
            new RegExp("^" + PAGE_PATHS.members + "/[A-Za-z0-9_-]+$").test(
                target,
            )
        )
    )
        return null;
    return basePath + path + url.search + url.hash;
}
