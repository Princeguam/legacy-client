import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { APP_LOCALE, APP_NAME, LEGAL_DETAILS, ROUTES } from '@/constants/strings'
import { CURRENT_YEAR } from '@/constants/values'
import { BrandLogo } from '@/components/shared/brand-logo/brand-logo'
import { Button } from '@/components/shared/Button'
import { LegalLinks } from '@/components/shared/legal/LegalLinks'
import { Card } from '@/components/shared/ui/card'
import './LegalLayout.css'

const lastUpdated = new Intl.DateTimeFormat(APP_LOCALE, {
    dateStyle: 'long',
    timeZone: 'UTC',
}).format(new Date(LEGAL_DETAILS.lastUpdated))

type LegalSection = { id: string; title: string; content: ReactNode }

export function LegalLayout({ title, sections }: { title: string; sections: LegalSection[] }) {
    const navigate = useNavigate()
    useEffect(() => {
        const previousTitle = document.title
        document.title = `${title} · ${APP_NAME}`
        const anchor = document.getElementById(window.location.hash.slice(1))
        if (anchor) anchor.scrollIntoView()
        else window.scrollTo(0, 0)
        return () => { document.title = previousTitle }
    }, [title])

    return <div className="legal-page">
        <a className="skip-link" href="#legal-main">Skip to content</a>
        <header className="legal-header">
            <div className="page-container legal-width legal-header-inner">
                <Link to={ROUTES.root} className="legal-brand"><BrandLogo /></Link>
                <Button onClick={() => void navigate(ROUTES.login)}>Sign in</Button>
            </div>
        </header>
        <main id="legal-main" className="page-container legal-width legal-main" tabIndex={-1} aria-labelledby="legal-title">
            <div className="legal-heading">
                <h1 id="legal-title" className="type-display">{title}</h1>
                <p className="type-label">Last updated <time dateTime={LEGAL_DETAILS.lastUpdated}>{lastUpdated}</time></p>
            </div>
            <div className="legal-grid">
                <nav className="legal-contents" aria-label="On this page">
                    <p className="type-label">On this page</p>
                    <ul role="list">
                        {sections.map(section => <li key={section.id}>
                            <a className="standalone-link type-label" href={`#${section.id}`}>{section.title}</a>
                        </li>)}
                    </ul>
                </nav>
                <Card className="legal-document" aria-labelledby="legal-title">
                    {sections.map(section => <section className="legal-section" key={section.id}>
                        <h2 className="type-title" id={section.id} tabIndex={-1}>{section.title}</h2>
                        {section.content}
                    </section>)}
                </Card>
            </div>
        </main>
        <footer className="legal-footer">
            <div className="page-container legal-width legal-footer-inner">
                <p className="type-caption">© {CURRENT_YEAR} {APP_NAME}</p>
                <LegalLinks />
            </div>
        </footer>
    </div>
}
