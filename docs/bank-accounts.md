# Admin bank-account page

`/admin/bank-accounts` lists actual cooperative accounts and creates an account after review. Its public preview stays empty and disables submission. The owner authorized listing/creation, shared payment-bank lookup and table-row activation/deactivation. Editing bank names/account names/account numbers remains outside this request.

The record contract is `{id, bankName, accountName, accountNumber, isActive}`. Keep account numbers as strings, preserving leading zeros. Types live in `types/bank-account.ts`; response parsers select these fields and reject malformed/duplicate records. Domain validation and display helpers live in `lib/bank-accounts.ts`.

`adminService.ts` uses GET `/api/admin/bank/all?page=1&count=10&by=createdAt&order=desc&isActive=true`. The table uses server pagination, supports bank-name sorting and sends an explicit true/false activity filter because the backend boolean parser defaults missing values to false. Loading prevents repeated requests; failed refresh retains labelled stale results with retry. Account/token changes cancel reads and remount state. There are no seeded or localStorage records.

POST `/api/admin/bank` sends trimmed `{bankName, accountName, accountNumber}` only. The handler assigns `isActive: true`, so the form does not offer an ignored activity control. Review displays all account details; pending submission blocks duplicates/Escape. Require a matching active record before clearing/closing and refreshing the first active page. Errors preserve values and review, with unchanged backend messages. No automatic mutation retry is made.

Shared GET `/api/bank/no` returns an unpaginated array of active bank records, currently including createdAt. `utilService.ts` selects the five public account fields, requires an actual session and sends its bearer token. Both member/admin transaction forms use this lookup through `useBankAccountOptions`; no role-specific paginated transaction history is used to derive bank options. Native selectors have persistent labels, loading/empty/error/retry states, and full selected bank/account details in their associated hint and review. Unknown, inactive or missing selections cannot submit. Preview selectors stay empty and never fetch.

## Table activity actions

The table retains a Status badge and a separate Actions column. Each row uses a compact native Active/Inactive dropdown that scrolls in the same table region as all other columns. Selecting the other status opens a compact confirmation without opening an account editor. `adminService.ts` sends `PUT /api/admin/bank/:bankId` with only `{isActive:boolean}`. The response must match the bank ID and requested activity; errors preserve confirmation and display the backend message unchanged, pending writes block duplicates/Escape, and account changes cancel requests. Successful writes refresh the current activity-filtered page; removal of the final row on a later page returns to the preceding page. Previews contain no invented rows or activity writes.

## Backend findings reported without edits

- The owner corrected admin bank GET to select `$Types.bankAccount` and attached authentication middleware to the shared bank router during this integration. Frontend calls send bearer authorization.
- The bank sorting whitelist spells accountNumber as acountNumber. The UI uses only valid bankName/createdAt sorts.
- The owner corrected the bank activity handler to read `req.params.bankId` from the declared `/:bankId` route. The frontend sends the path ID and activity boolean only, without a duplicated query ID. Creation duplicate checks are separate from insertion; the unique accountNumber constraint is the final server guard.

No server file was edited. Run `test:bank-accounts`, `test:payment-options`, `test:browser -- --bank-settings-only` and `test:browser -- --mobile-controls-only`. Mocks do not establish live connectivity.
