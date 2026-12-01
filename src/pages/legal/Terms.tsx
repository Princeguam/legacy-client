import { Link } from 'react-router-dom'
import { LEGAL_DETAILS, PAGE_LABELS, ROUTES } from '@/constants/strings'
import { LegalLayout } from '@/layouts/LegalLayout'

const { applicationName, operatorName, supportEmail } = LEGAL_DETAILS

export function Terms() {
    return <LegalLayout title={PAGE_LABELS.terms} sections={[
        {
            id: 'acceptance-and-eligibility',
            title: 'Acceptance and eligibility',
            content: <p>
                By using {applicationName}, you agree to these Terms of Service with {operatorName}. You must be at least 18 years old
                and legally able to enter a binding agreement. If you act for a cooperative, you must have its authority to do so.
            </p>,
        },
        {
            id: 'the-service',
            title: 'The service',
            content: <p>
                {applicationName} helps cooperatives manage membership, track dues and deposits, review payments and share meeting
                information. Optional Google Calendar syncing is being prepared for cooperative meetings and reminders.
            </p>,
        },
        {
            id: 'account-responsibilities',
            title: 'Your account',
            content: <p>
                Keep your login credentials secure, provide accurate and current information, and contact support promptly if you suspect
                unauthorized use of your account. Use your account within the permissions of your cooperative role.
            </p>,
        },
        {
            id: 'google-calendar',
            title: 'Google Calendar',
            content: <p>
                The Calendar connection is optional. The holder of the single designated Google account must authorize the connection for
                the cooperative. By granting access, that account holder authorizes {applicationName} to interact with the calendar only
                within the permissions granted and for the purposes described in the{' '}
                <Link to={ROUTES.privacy}>{PAGE_LABELS.privacy}</Link>. Use of Google Calendar is also subject to the{' '}
                <a href="https://policies.google.com/terms">Google Terms of Service</a>.
            </p>,
        },
        {
            id: 'acceptable-use',
            title: 'Acceptable use',
            content: <p>
                You must use the service lawfully. Fraudulent transactions, impersonation, unauthorized access to accounts or records,
                automated scraping without permission, and interference with the operation or security of the service are prohibited.
            </p>,
        },
        {
            id: 'intellectual-property',
            title: 'Intellectual property',
            content: <p>
                {applicationName}’s branding, software and service content belong to {operatorName} or its licensors, subject to
                applicable licences. You retain your rights in the personal information and calendar entries you provide. You grant us
                permission to process that information as needed to provide the service and as described in the{' '}
                <Link to={ROUTES.privacy}>{PAGE_LABELS.privacy}</Link>.
            </p>,
        },
        {
            id: 'availability-and-liability',
            title: 'Availability and liability',
            content: <>
                <p>To the extent permitted by law, we provide the service on an “as is” and “as available” basis without implied warranties.
                    Third-party services, including the Google Calendar API, may experience outages outside our control.</p>
                <p>To the extent permitted by law, {operatorName} excludes liability for indirect or consequential losses arising from use
                    of the service or third-party outages. Rights and remedies that applicable law makes mandatory continue to apply.</p>
            </>,
        },
        {
            id: 'suspension-and-termination',
            title: 'Suspension and termination',
            content: <p>
                We may suspend or terminate your access if you violate these terms, engage in fraud or pose a security risk. You may stop
                using the service at any time. The designated Google account holder can disconnect Calendar access by revoking the
                connection in <a href="https://myaccount.google.com/connections">Google Account third-party connections</a>.
            </p>,
        },
        {
            id: 'governing-law-and-contact',
            title: 'Governing law and contact',
            content: <p>
                These terms are governed by the laws of the Federal Republic of Nigeria, subject to any mandatory rights under applicable
                law. For questions about these terms or help with the service, email{' '}
                <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
            </p>,
        },
    ]} />
}
