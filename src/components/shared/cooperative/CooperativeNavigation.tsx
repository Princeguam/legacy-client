import { ArrowLeft } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import type { To } from 'react-router-dom'
import { COOPERATIVE_PAYMENT_VIEWS, PAGE_LABELS, PAGE_PATHS } from '@/constants/strings'
import { useProduct } from '@/components/shared/product/product-context'
import './cooperative.css'

export function BackLink({ to, children }: { to: To; children: string }) {
    return <div><Link className="standalone-link type-label" to={to}><ArrowLeft size={16} aria-hidden="true" />{children}</Link></div>
}

export function CooperativeSections() {
    const { basePath } = useProduct()
    return (
        <nav className="cooperative-sections" aria-label="Cooperative sections">
            <NavLink end to={`${basePath}/${PAGE_PATHS.cooperative}`}>Overview</NavLink>
            <NavLink to={`${basePath}/${PAGE_PATHS.meetings}`}>{PAGE_LABELS.meetings}</NavLink>
            <NavLink to={`${basePath}/${PAGE_PATHS.obligations}`}>{PAGE_LABELS.obligations}</NavLink>
        </nav>
    )
}

export function ObligationTabs({ charges }: { charges: boolean }) {
    const { basePath } = useProduct()
    const path = `${basePath}/${PAGE_PATHS.obligations}`
    return <nav className="cooperative-sections" aria-label="Dues and charges views">
        <Link to={path} aria-current={!charges ? 'page' : undefined}>{COOPERATIVE_PAYMENT_VIEWS.due}</Link>
        <Link to={`${path}?view=charges`} aria-current={charges ? 'page' : undefined}>{COOPERATIVE_PAYMENT_VIEWS.charge}</Link>
    </nav>
}
