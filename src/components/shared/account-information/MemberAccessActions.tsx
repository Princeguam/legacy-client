import { useEffect, useRef, useState } from 'react'
import { ShieldCheck, ShieldMinus, UserRoundCheck, UserRoundX } from 'lucide-react'
import { MEMBER_ACCESS_LABELS, MEMBER_ACCESS_MESSAGES, USER_ROLES } from '@/constants/strings'
import type { AuthSession } from '@/types/Auth'
import type { ApiUser, MemberAccessAction } from '@/types/user'
import { Button } from '@/components/shared/Button'
import { Card } from '@/components/shared/ui/card'
import { Dialog } from '@/components/shared/ui/dialog'
import { Badge } from '@/components/shared/ui/badge'
import { setMemberActivity, setMemberAdmin } from '@/services/adminService'
import { isValidSession } from '@/services/authService'
import { memberName } from '@/lib/members'
import { notify } from '@/lib/notify'

export function MemberAccessActions({ session, user, onUpdated }: { session: AuthSession; user: ApiUser; onUpdated: (user: ApiUser) => void }) {
    const [action, setAction] = useState<MemberAccessAction | null>(null)
    const [saving, setSaving] = useState(false)
    const submitting = useRef(false)
    const controller = useRef<AbortController | null>(null)
    const ownAccount = String(user.id) === String(session.user.id)
    const blocked = saving || ownAccount || user.isDeleted
    const activityAction = user.isActive === false ? 'enable' : 'disable'
    const adminAction = user.role === USER_ROLES.admin ? 'demote' : 'promote'
    const description = action === 'disable' ? 'Confirm that this user should no longer have account access.' : action === 'enable' ? 'Restore this user’s account access.' : action === 'demote' ? 'Remove administrator permissions. This user will have member access. This also disables their account.' : 'Grant this user administrator access. This also activates their account.'
    useEffect(() => () => controller.current?.abort(), [])

    async function confirm() {
        if (submitting.current || !action || user.isDeleted || ownAccount || !isValidSession(session)) return
        submitting.current = true
        setSaving(true)
        const request = new AbortController()
        controller.current = request
        try {
            const result = await (action === 'disable' || action === 'enable' ? setMemberActivity(session, user.id, action === 'enable', request.signal) : setMemberAdmin(session, user.id, action === 'promote', request.signal))
            if (request.signal.aborted || !isValidSession(session)) return
            onUpdated(result)
            setAction(null)
            notify.success(action === 'disable' ? MEMBER_ACCESS_MESSAGES.disabled : action === 'enable' ? MEMBER_ACCESS_MESSAGES.enabled : action === 'demote' ? MEMBER_ACCESS_MESSAGES.demoted : MEMBER_ACCESS_MESSAGES.promoted)
        } catch (error) { if (!request.signal.aborted) notify.error(error, MEMBER_ACCESS_MESSAGES.failed) }
        finally { submitting.current = false; if (!request.signal.aborted) setSaving(false) }
    }

    return <Card className="product-card member-access-actions">
        <div className="card-heading"><h2 className="type-title">Account access</h2>{user.isActive !== undefined && <Badge tone={user.isActive ? 'success' : 'danger'}>{user.isActive ? MEMBER_ACCESS_LABELS.enabled : MEMBER_ACCESS_LABELS.disabled}</Badge>}</div>
        <p>Manage this user’s access and administrator permissions.</p>
        {ownAccount && <p className="type-label">{MEMBER_ACCESS_MESSAGES.self}</p>}
        {user.isDeleted && <p className="type-label">This account has been deleted.</p>}
        <div className="inline-actions">
            <Button variant={activityAction === 'disable' ? 'danger' : 'outline'} disabled={blocked || user.isActive === undefined} onClick={() => setAction(activityAction)}>{activityAction === 'enable' ? <UserRoundCheck aria-hidden="true" /> : <UserRoundX aria-hidden="true" />}{user.isActive === undefined ? 'Account activity unavailable' : MEMBER_ACCESS_LABELS[activityAction]}</Button>
            <Button variant="outline" disabled={blocked} onClick={() => setAction(adminAction)}>{adminAction === 'demote' ? <ShieldMinus aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}{MEMBER_ACCESS_LABELS[adminAction]}</Button>
        </div>
        <Dialog mobileSize="content" open={action !== null} onOpenChange={open => { if (!open) setAction(null) }} title={MEMBER_ACCESS_LABELS[action ?? adminAction]} description={description} busy={saving} footer={<Button variant={action === 'disable' || action === 'demote' ? 'danger' : 'primary'} loading={saving} onClick={confirm}>{MEMBER_ACCESS_LABELS[action ?? adminAction]}</Button>}>
            <dl className="detail-list"><div><dt>User</dt><dd>{memberName(user)}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Change</dt><dd>{MEMBER_ACCESS_LABELS[action ?? adminAction]}</dd></div></dl>
        </Dialog>
    </Card>
}
