import { useEffect, useState } from 'react'
import { MEETING_STATUS_REFRESH_MS } from '@/constants/values'

export function useMeetingTime(heldAt?: string) {
    const [now, setNow] = useState(Date.now)
    useEffect(() => {
        let timer: number
        const start = heldAt ? Date.parse(heldAt) : null

        function update() {
            window.clearTimeout(timer)
            const current = Date.now()
            setNow(current)
            const delay = start !== null && start > current ? Math.min(start - current, MEETING_STATUS_REFRESH_MS) : MEETING_STATUS_REFRESH_MS
            timer = window.setTimeout(update, delay)
        }

        timer = window.setTimeout(update, heldAt ? 0 : MEETING_STATUS_REFRESH_MS)
        window.addEventListener('focus', update)
        document.addEventListener('visibilitychange', update)
        return () => {
            window.clearTimeout(timer)
            window.removeEventListener('focus', update)
            document.removeEventListener('visibilitychange', update)
        }
    }, [heldAt])
    return now
}
