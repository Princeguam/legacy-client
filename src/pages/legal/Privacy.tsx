import { LEGAL_DETAILS, PAGE_LABELS } from '@/constants/strings'
import { LegalLayout } from '@/layouts/LegalLayout'

const { applicationName, operatorName, supportEmail } = LEGAL_DETAILS

export function Privacy() {
    return <LegalLayout title={PAGE_LABELS.privacy} sections={[
        {
            id: 'who-we-are',
            title: 'Who we are',
            content: <p>
                {applicationName} is a cooperative management service operated by {operatorName}. This policy explains how we handle
                personal information, including information received from Google APIs. For privacy questions, email{' '}
                <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
            </p>,
        },
        {
            id: 'data-we-collect',
            title: 'Data we collect',
            content: <ul>
                <li><strong>Account and profile information.</strong> This includes your name, email address and account identifier when
                    your account is created or you sign in. It also includes contact details, profile information and photos you or your
                    cooperative provide.</li>
                <li><strong>Cooperative records.</strong> We process contribution and dues records, payment dates and amounts, bank details
                    used for the cooperative’s records, receipts, and feedback or attachments you submit.</li>
                <li><strong>Google authorization and Calendar data.</strong> The integration uses a single designated Google account for
                    the cooperative. Google returns authorization tokens when the account holder grants access.
                    The requested scope is <code>https://www.googleapis.com/auth/calendar</code>. This is full Calendar access. It allows
                    reading, creating, editing and deleting events, as well as viewing, editing, sharing and permanently deleting
                    calendars the designated account can access. When syncing is available, we will process the event details needed
                    for those features, such as event titles, dates, times and calendar or event identifiers.</li>
            </ul>,
        },
        {
            id: 'data-use',
            title: 'How we use data',
            content: <>
                <p>We use account and cooperative records to manage membership, track contributions, review payments, and provide account support.</p>
                <p>Calendar syncing is being prepared. Any use of Google Calendar data is limited to providing or supporting the
                    optional calendar features for the cooperative, such as syncing meeting times, dues dates and payment reminders.
                    Advertising and data brokering are prohibited uses of that data.</p>
            </>,
        },
        {
            id: 'google-limited-use',
            title: 'Google Limited Use',
            content: <p>
                {applicationName}’s use and transfer to any other app of information received from Google APIs will adhere to the
                Google API Services User Data Policy, including the Limited Use requirements.{' '}
                <a href="https://developers.google.com/terms/api-services-user-data-policy#limited-use">Read Google’s policy</a>.
            </p>,
        },
        {
            id: 'storage-and-retention',
            title: 'Security and retention',
            content: <>
                <p>The public service uses HTTPS and restricts access to account records according to each user’s role. The service
                    saves your signed-in session in your browser. Google handles the Google account password on its own sign-in page.
                    The current authorization exchange handles Google tokens in memory for the request.</p>
                <p>Any Google tokens retained for syncing will be encrypted at rest on the server and accessible only to the systems
                    that need them. We will retain Google Calendar data only as long as needed for the authorized integration and
                    delete retained tokens and copied Calendar data when the connection is removed, subject to legal retention requirements.</p>
                <p>We keep account records while the account is active. After closure, we retain information only for as long as needed
                    to meet financial or legal recordkeeping obligations, resolve disputes, or prevent fraud.</p>
            </>,
        },
        {
            id: 'data-sharing',
            title: 'Who receives data',
            content: <p>
                We prohibit the sale or rental of personal and Google Calendar data. We share information as needed with authorized
                cooperative staff, with essential providers such as hosting and database services, or where the law requires disclosure.
                Any transfer of Google data is subject to Google’s Limited Use requirements.
            </p>,
        },
        {
            id: 'rights-and-revocation',
            title: 'Your rights and Google access',
            content: <>
                <p>The designated account holder can revoke {applicationName}’s access at any time in{' '}
                    <a href="https://myaccount.google.com/connections">Google Account third-party connections</a>.
                    Once in-app calendar controls are available, the account holder will also be able to disconnect there.</p>
                <p>To request disconnection or ask to access, correct or delete your personal information, contact{' '}
                    <a href={`mailto:${supportEmail}`}>{supportEmail}</a>. We handle requests in accordance with applicable law.</p>
            </>,
        },
        {
            id: 'policy-updates',
            title: 'Changes to this policy',
            content: <p>
                The date at the top of this page is the effective date of this version. We publish updates here and notify affected
                users of material changes by email or through the service.
            </p>,
        },
    ]} />
}
