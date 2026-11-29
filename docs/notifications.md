# Backend notifications

Signed-in member and administrator workspaces share the account's notification endpoints through `src/services/userService.ts`. Requests carry the stored access token using the existing `apiClient.ts` helper. The frontend targets `/api/notification`, matching the notification router's name; the main backend API router now mounts it at that prefix. No backend files were changed by the frontend agent.

## Contract and UI

- `GET /api/notification/all?page=1&count=1&unRead=true&by=created&order=desc` supplies the bell's full unread count from `totalItems`.
- The panel requests the first five records with `count=5`. The Notifications page requests the history with `all=true` and presents ten items per page after ordering unread first, newest first within each group. Both omit `unRead` for history. The server returns `page`, `count`, `totalPages`, `totalItems`, and `pageData` in the shared envelope.
- `PUT /api/notification/:notificationId?isRead=true` marks one notification as read. It sends no JSON body and requires a success envelope with `data: null`.
- `PUT /api/notification/all` marks all notifications for the account as read, also acknowledging with `data: null`.

`src/types/notification.ts` declares the notification record and list/read response types. `PaginatedApiData<T>` in `src/types/api.ts` is reusable for later list endpoints. A notification contains numeric `id` and `userId`, type (`Deposit`, `Deposit_Approved`, `Deposit_Rejected`, `Dues`, `Fine` or `General`), `title`, `body`, nullable `link`, nullable `readAt`, and `created`. Each type has a distinct icon and accessible name. Dates arrive as JSON strings. Services validate the envelope, pagination, notification shape, dates, unique IDs, unread state on count requests and ownership before rendering. Unexpected fields are excluded. Errors preserve backend messages, numeric codes and HTTP status.

The bell opens a 480px desktop popover with a blurred backdrop and viewport margins on small screens. Rows place the notification icon on the left, then title, body and timestamp, with an unread dot on the right. Long content and the five recent items scroll inside the panel while See all stays in the header. See all links to `/user/notifications` or `/admin/notifications`. A refresh failure retains and labels the last loaded records and count. The count starts unknown and changes only on acknowledgement from a list read.

Mark as read and Mark all as read are on the full page. These actions wait for a server acknowledgement, block duplicates and refresh both the list and the bell count when complete. Acknowledged rows are retained in memory for the current session if the backend history omits them. Errors retain the list and allow retry. If a page is no longer available, the page selects the last valid one. The bell count refreshes on shell entry, opening the popover, window focus and acknowledged read actions. The recent list refreshes on open and the full page offers explicit Refresh.

Notification data remains in memory, scoped to the active account and token. Account changes and sign-out replace the inbox and abort outstanding requests. Public previews show an empty account history and retain labelled Cooperative examples in the bell without making authenticated requests.

`lib/notifications.ts` formats timestamps and accepts links only to implemented routes in the same workspace. The notification body is available in both lists. The bell uses native popover light dismissal and keyboard focus return. Text wraps with the approved semantic tokens.

## Backend findings reported without edits

1. The previously missing NotificationRoute mount is resolved in the current source; it is mounted at `/api/notification`.
2. The current list route always adds `readAt: null` because `parseBoolean()` returns a boolean for every input. The panel and history page request account history by omitting `unRead`. Previously read notifications and read history across reloads are available when the backend applies that filter only to unread requests.
3. The individual PUT uses the truthiness of `req.query.isRead`. The string `"false"` is truthy and still marks a notification read. This integration uses only `isRead=true`; a future mark-unread flow needs the backend boolean behavior corrected or the query omitted according to the current implementation.
4. List `count` can be zero, but total pages are computed by dividing by it. The frontend requests one, five or ten records, depending on the view.
5. The previously reported authentication mismatch is resolved: current login and middleware both use `expiresIn`.

Live notification reads/writes must be verified with a running backend and a valid account. Frontend mocks do not establish live connectivity.

## Checks

`npm run build`, `npm run lint`, `npm run test:pages` and `npm run test:notifications` passed. The notification tests verify list counts/pagination, record and ownership validation, exact GET/PUT query/header/body contracts, null acknowledgements, malformed/server/network errors, cancellation and workspace links.

Focused headless Chrome checks passed with backend-shaped mocked responses: initial unknown counts, loading/error/retry, server records and unread totals independent of pagination, individual/all read actions, pending-state preservation, duplicate prevention, failed-write recovery, last-page correction, persisted read state on reload, confirmed zero, late-response/account isolation, wrong-owner rejection, admin/member scope and preview isolation. Trusted pointer and keyboard events checked busy Escape behavior, modal focus return and tab containment. Desktop/320px reflow, 200% text, reduced motion and forced colours passed; captured layouts were visually reviewed. The dialog layout wraps long titles and messages at enlarged sizes. The 320px viewport provides reflow equivalent to a 1280px viewport at 400% zoom; actual browser zoom controls and screen readers were not tested. No live backend request was claimed; the remaining query findings are reported for the owner.

Email/push preferences in Settings remain device-local because the notification router does not provide preference endpoints.

Account read errors and acknowledged read actions now use shared Sonner error/success helpers. Backend messages pass through unchanged; read recovery controls, stale counts and duplicate/pending guards remain. See `uploads.md` for the reusable toaster.
