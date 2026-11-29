import { notify } from '@/lib/notify'
import { RequestRecovery } from '@/components/shared/product/RequestRecovery'
import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { COMMON_LABELS, PAYMENT_MESSAGES } from '@/constants/strings'
import { PAGE_SIZES } from '@/constants/values'
import type { AuthSession } from '@/types/Auth'
import type { ApiTransaction, TransactionListData, TransactionListQuery, TransactionScope } from '@/types/transaction'
import { Button } from '@/components/shared/Button'
import { Card } from '@/components/shared/ui/card'
import { PageLoader } from '@/components/shared/page-loader/PageLoader'
import { TransactionList } from '@/components/shared/product/TransactionList'
import { TransactionDetails } from './TransactionDetails'
import { isValidSession } from '@/services/authService'
import { getTransactions } from '@/services/userService'
import { getMemberTransactions, getTransactions as getAdminTransactions } from '@/services/adminService'

export function TransactionHistory({ session, preview, query, scope, onPageChange, onNotice }: { session: AuthSession | null; preview: boolean; scope: TransactionScope; query: TransactionListQuery; onPageChange: (page: number) => void; onNotice: (message: string) => void }) {
  const [data, setData] = useState<TransactionListData | null>(preview ? { page: 1, count: 0, totalItems: 0, totalPages: 0, pageData: [] } : null)
  const [loading, setLoading] = useState(!preview)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [selected, setSelected] = useState<{ id: number; open: boolean; attempt: number } | null>(null)
  const historyHeading = useRef<HTMLHeadingElement>(null)
  const system = scope.kind === 'system'
  const memberId = scope.kind === 'member' ? scope.memberId : undefined
  useEffect(() => {
    if (preview || !session) return
    const controller = new AbortController()
    const request = memberId !== undefined ? getMemberTransactions(session, memberId, query, controller.signal) : system ? getAdminTransactions(session, query, controller.signal) : getTransactions(session.accessToken, session.user, query, controller.signal)
    request.then(result => {
      if (controller.signal.aborted || !isValidSession(session)) return
      setData(result)
      setLoading(false)
    }).catch(error => { if (!controller.signal.aborted) { setError('failed'); notify.error(error, PAYMENT_MESSAGES.loadFailed); setLoading(false) } })
    return () => controller.abort()
  }, [session, system, preview, query, memberId, attempt])

  function refresh() { setError(''); setLoading(true); setAttempt(value => value + 1) }
  function openDetails(record: ApiTransaction) {
    setSelected(previous => ({ id: record.id, open: true, attempt: (previous?.attempt ?? 0) + 1 }))
  }
  function reviewCompleted(message: string) {
    onNotice(message)
    refresh()
    requestAnimationFrame(() => historyHeading.current?.focus({ preventScroll: true }))
  }
  const invalidPage = data && query.page > Math.max(1, data.totalPages)
  return <><Card className="product-card transaction-history" aria-busy={loading || undefined}>
    <div className="card-heading"><h2 ref={historyHeading} tabIndex={-1} className="type-title">{COMMON_LABELS.transactionHistory}</h2>{!preview && <Button variant="outline" loading={loading} onClick={refresh}><RefreshCw aria-hidden="true" />Refresh</Button>}</div>
    {error && <RequestRecovery stale={!!data} onRetry={refresh} />}
    {loading && <PageLoader />}
    {data && <>
      <TransactionList rows={data.pageData} admin={system} disabled={loading || !!error} onSelect={openDetails} />
      {invalidPage ? <Button variant="outline" onClick={() => onPageChange(Math.max(1, data.totalPages))}>Go to the last available page</Button> : data.totalPages > 0 && <div className="pagination"><p className="type-label" role="status">{(query.page - 1) * PAGE_SIZES.transactions + 1}–{(query.page - 1) * PAGE_SIZES.transactions + data.count} of {data.totalItems} transactions{error ? ' · last loaded results' : ''}</p><nav className="pagination-controls" aria-label="Transaction pagination"><Button variant="outline" disabled={loading || !!error || query.page === 1} onClick={() => onPageChange(query.page - 1)}>{COMMON_LABELS.previous}</Button><span className="type-label">Page {query.page} of {data.totalPages}</span><Button variant="outline" disabled={loading || !!error || query.page >= data.totalPages} onClick={() => onPageChange(query.page + 1)}>{COMMON_LABELS.next}</Button></nav></div>}
    </>}
  </Card>
  {selected && session && <TransactionDetails key={selected.attempt} id={selected.id} session={session} scope={scope}
    open={selected.open} onOpenChange={open => setSelected(current => current && { ...current, open })}
    onReviewed={reviewCompleted} />}
  </>
}

