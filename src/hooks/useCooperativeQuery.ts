import { useSearchParams } from 'react-router-dom'

export function useCooperativeQuery() {
    const [params, setParams] = useSearchParams()

    function filter(key: string, value: string) {
        const next = new URLSearchParams(params)
        if (value) next.set(key, value)
        else next.delete(key)
        next.delete('page')
        setParams(next, { replace: true })
    }

    function changePage(page: number) {
        const next = new URLSearchParams(params)
        if (page === 1) next.delete('page')
        else next.set('page', String(page))
        setParams(next)
    }

    function clearFilters() {
        setParams({}, { replace: true })
    }

    return { params, filter, changePage, clearFilters }
}

export function readCooperativeOption<Value extends string>(
    value: string | null,
    options: Readonly<Record<Value, string>>,
    fallback: NoInfer<Value>,
): Value {
    return value !== null && Object.hasOwn(options, value) ? value as Value : fallback
}
