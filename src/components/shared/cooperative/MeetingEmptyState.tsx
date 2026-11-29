import { CalendarDays } from 'lucide-react'
import { Button } from '@/components/shared/Button'
import { Card } from '@/components/shared/ui/card'
import { COMMON_LABELS } from '@/constants/strings'

export function MeetingEmptyState({ onClear }: { onClear?: () => void }) {
    return <Card className="product-card">
        <div className="empty-state">
            <CalendarDays aria-hidden="true" />
            <div className="meeting-empty-copy" role="status">
                <h2 className="type-title">{onClear ? 'No meetings match your filters' : 'No meetings yet'}</h2>
                <p>{onClear ? 'Try a different search or adjust your filters.' : 'Scheduled meetings will appear here.'}</p>
            </div>
            {onClear && <Button variant="outline" onClick={onClear}>{COMMON_LABELS.clearFilters}</Button>}
        </div>
    </Card>
}
