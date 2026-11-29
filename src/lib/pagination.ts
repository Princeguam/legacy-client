export function readPage(requestedPage: string | null): number {
    const requested = requestedPage && /^[1-9]\d*$/.test(requestedPage) ? Number(requestedPage) : 1
    return Number.isSafeInteger(requested) ? requested : 1
}

