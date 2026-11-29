import { ArrowRight, Landmark } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PAGE_LABELS, PAGE_PATHS } from '@/constants/strings'
import { Card } from '@/components/shared/ui/card'
import { BackLink } from '@/components/shared/cooperative/CooperativeNavigation'
import { PageHeader } from '@/components/shared/product/PageHeader'
import { useProduct } from '@/components/shared/product/product-context'
import { UnderConstruction } from '@/pages/progress/UnderConstruction'

export function Portfolio() {
    const { basePath } = useProduct()
    return (
        <div className="page-stack">
            <PageHeader title={PAGE_LABELS.portfolio} description="Cooperative loan information and services." />
            <div className="cooperative-home-grid">
                <Card className="product-card cooperative-home-card">
                    <div className="holding-icon"><Landmark aria-hidden="true" /></div>
                    <div className="cooperative-home-card-body">
                        <h2 className="type-title">{PAGE_LABELS.loans}</h2>
                        <p>Loan information and applications are being prepared.</p>
                    </div>
                    <div><Link className="standalone-link type-label" to={`${basePath}/${PAGE_PATHS.loans}`}>
                        View loan details<ArrowRight size={16} aria-hidden="true" />
                    </Link></div>
                </Card>
            </div>
        </div>
    )
}

export function Loans() {
    const { basePath } = useProduct()
    return <div className="page-stack">
        <BackLink to={`${basePath}/${PAGE_PATHS.portfolio}`}>Back to Portfolio</BackLink>
        <UnderConstruction description="We’re preparing loan information and applications." />
    </div>
}
