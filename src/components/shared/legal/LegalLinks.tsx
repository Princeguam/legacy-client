import { NavLink } from 'react-router-dom'
import { PAGE_LABELS, ROUTES } from '@/constants/strings'

export function LegalLinks() {
    return <nav className="inline-actions" aria-label="Legal">
        <NavLink className="standalone-link type-label" to={ROUTES.privacy}>{PAGE_LABELS.privacy}</NavLink>
        <NavLink className="standalone-link type-label" to={ROUTES.terms}>{PAGE_LABELS.terms}</NavLink>
    </nav>
}
