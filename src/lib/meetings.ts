import { APP_LOCALE, COOPERATIVE_TIME_ZONE } from '@/constants/strings'

const dateTime = new Intl.DateTimeFormat(APP_LOCALE, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: COOPERATIVE_TIME_ZONE,
})

export function formatMeetingTime(instant: string) {
    return dateTime.format(new Date(instant))
}

export function googleMeetingUrl(input: string) {
    try {
        const url = new URL(input.trim())
        return url.origin === 'https://meet.google.com' && !url.username && !url.password &&
            /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(url.pathname)
            ? url.href : null
    } catch {
        return null
    }
}

