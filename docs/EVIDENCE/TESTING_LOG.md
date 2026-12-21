# Verification · 15 December 2026

Windows, Node 24.14.1, npm 11.11.0. Vitest 5.1.2 ran two tests across two files. Both passed.

- tests/policies.test.ts applies the foundation migration in PGlite with mocked auth.uid and three fictional identities. Checks workspace filtering, per-society roles, cross-society references, admin inserts, protected history and anonymous denial.
- tests/ui.test.tsx opens and exits the fictional preview in jsdom.
- npm run build passed TypeScript checking and Vite 8.4.3 production bundling.

Still to verify separately — hosted Auth and PostgREST integration, email delivery, browser layout and CI. No production data used.

## Follow-up
[First GitHub Actions run](https://github.com/sakshikp1401-lab/SocietyShield/actions/runs/49531009722) passed. Local tests and build passed after formatting. The hosted project reported email Auth enabled. A signed-out REST request to societies returned HTTP 401. A read-only PostgreSQL query confirmed RLS enabled on all five application tables. The build with local public configuration also passed. Authenticated browser flow, email delivery and mobile layout remain unverified.

## Milestone 2 · 15 December 2026
Both Vitest tests passed and the production build passed. Expanded PostgreSQL checks cover rejected stale revisions, rollback of invalid content, audience inheritance, two-society isolation, read-only member permissions, pinned evidence and delay reasons. The jsdom preview test exercises timeline, document filtering, history and activity. Live SQL inspection confirmed RLS on both new public tables and no authenticated direct read or update on private PDF data. Hosted browser upload and email flow remain unverified.

## Milestone 3 · 15 December 2026
All four Vitest files and four tests passed after narrowing an ambiguous preview selector to the two-version minutes. Production build passed. Tests cover cross-society access, question publication, staff-only writes, evidence audience and consent restrictions, corrections and capacity, absent decisions, count rounding and the comparison preview. The staff form uses a mocked RPC. Hosted checks found RLS enabled and direct authenticated read and insert privileges absent for the four new tables. The signed-out participation request returned HTTP 401. Signed-in multi-account browser and mobile verification remain pending.

## Milestone 4 · 15 December 2026
Six tests in five files passed with two workers. TypeScript and Vite production build passed. The first simulated member form test clicked a disabled submit button while the roster loaded. It now waits for readiness. Embedded PostgreSQL checks included wrong-email rejection, cancelled and replayed invites, role restrictions, unit scope, private evidence rejection and snapshot revocation. Hosted SQL confirmed RLS on the three new tables, no anonymous direct reads and no direct invitation or link reads for ordinary authenticated clients. Anonymous inbox access returned 401.

Headless Chrome opened all nine fictional preview tabs at 1366 and 390 CSS pixels with no page-level horizontal overflow. Repeated after navigation adjustments. Captured the English and Marathi dashboards under screenshots. Signed-in multi-account acceptance and real email delivery were not exercised.

## Milestone 5 · 15 December 2026
Seven tests in six files passed. The full production build passed after restoring a missing simulation component. The offline build was opened from disk in Chrome at 1366px and 390px. Both passed the five-step walkthrough, v1 download, attendance shortfall, reset, nine-tab overflow checks and Marathi switch. No browser fetch or XHR calls occurred in the demo. An ambiguous minutes selector was changed to an exact match. Screenshot capture timed out during concurrent build work and was separated from the functional test. The fictional desktop capture is in screenshots/tour-1366.png. These checks do not exercise hosted authentication or email delivery.

## Milestone 6 · 17 December 2026
The public app and standalone demo compiled. The first translation pass incorrectly wrapped a TypeScript type and was corrected. The existing tour test exceeded five seconds under local load, so its timeout was increased without changing assertions. The full suite then passed ten tests in seven files. Coverage includes two societies and all three roles, duplicate layout rollback, mixed wing preview, selecting Lotus 102 for an active account or invitation, assignment privacy, acceptance, reassignment and Hindi navigation. Database integration tests use simulated Auth identities. The hosted migration was applied after checking its target. Hosted checks confirmed member_units RLS, no direct client insert and no anonymous read or setup execution. External email delivery was not tested.

## 17 December 2026 - Password accounts

All 13 tests in eight suites passed with npm test -- --maxWorkers=2 after correcting the resend confirmation. Mock Auth checks cover registration, mismatch, incorrect credentials, verification resend, recovery and password updates. Existing database permission checks passed. npm run build passed with a 526.70 kB chunk warning. SMTP sender verification, real inbox delivery and end-to-end authenticated session restoration remain untested.

## 17 December 2026 - Live authentication after SMTP setup

Verified the deployed app targets the linked Supabase project and email confirmation is required. The live SDK test created a fresh test identity without a session. Password sign-in returned email_not_confirmed before verification. The tester confirmed inbox delivery, automatic sign-in via the link and persistence after refresh. The SDK then verified the same confirmed identity, restored its session in another client, cleared the local session, signed in again with the password and requested recovery successfully.

All 13 tests passed across eight suites. The build succeeded with a chunk size warning. Deployed form navigation passed at 1366 and 390 pixels. Scope was one Gmail inbox. No society invitations or membership changes were made.
The tester confirmed that the reset email arrived, the new password was saved and sign-in succeeded after signing out using the new password.

## 17 December 2026 - Flat invitations

All 14 tests across nine suites passed. Coverage includes cross-society denial, cancellation, cooldown, missing password, an unsuccessful password save, automatic entry and flat assignment. Production build passed with a 528.40 kB chunk warning. Verified the hosted target and deployed only the invitation migration and send-invitation function with JWT checks enabled. Live preflight succeeded and unauthenticated POST returned 401. Sending and password setup were simulated for these tests.

## 17 December 2026 - Password-first registration

With approval, a fictional live administrator created a society and a flat invitation. Supabase accepted the mail request. The tester confirmed the admin email arrived but reported no resident email. Membership remained pending. The original admin was provisioned with a temporary password. Revised registration to request email only and require a password update after verification. All 14 tests and build passed (528.52 kB chunk warning). Checked the target and applied the password-first migration. Full live resident onboarding remains unconfirmed.

## 18 December 2026 - Society services

All 18 tests across 10 suites passed after correcting the directory profile load and SQL delimiter. Tested two societies and three roles, denied service activation, tenant invitation scope and cancellation, address reconfirmation, signup and default records. Production build passed with a 541.75 kB bundle warning and the offline demo compiled. Verified the target and deployed only the services migration. No Google Places variable was configured. No utility integrations or live email deliveries were tested.

## 18 December 2026 - Password session and utility feeds

First approved live test registered a fictional society and confirmed the invited flat, but the invitation opened the workspace immediately. A provisioned password was insufficient evidence of login. Added a signed password authentication method check. The second live admin registration confirmed the admin role and flat setup. The invited resident saw only password setup and the hosted check showed verified email with no password session or membership at that point.

The full 18-test suite passed, followed by the additional notification test. Production build and offline demo passed with a 544.62 kB bundle warning. Deployed the two reviewed migrations. Simulated water threshold transitions, electricity outage and restoration, deduplication, tenant isolation and browser notification suppression. The live endpoint rejected a missing source key. No real water hardware or authorized utility feed was connected.

The second live invitation reached password setup. After opening the link the database confirmed verified email, no password session and no membership. The tester initially reached the society choice screen while the invited account remained pending. First login now prefills the verified address in memory to avoid alias mismatches. All 20 tests across 11 suites passed and the updated build succeeded with a bundle warning. Desktop and mobile smoke tests passed for both the corrected demo link and the public workspace.

## Member form rental eligibility

Rental permission now appears only for owners with a selected or assigned flat. The production build passed with a bundle size warning. The local full run passed ten suites but a worker failed to start for the wing suite. The wing suite passed all three tests independently. All three dashboard tests passed including the added unassigned-owner case. Mock invitations only. No live member records changed.

## Community navigation and posting

The full 21 tests and two additional route and Maps tests passed. Production build passed with a 556 kB bundle warning. After correcting the mock participation response, Chrome passed at 1366 and 390 pixels using intercepted fictional member and admin sessions. Checks covered posting, Back, reload, profile, directions, documents, timeline, utilities and role visibility. No real announcement was published. Google API keys were unavailable, so keyed suggestions and automatic map rendering were not tested.

## Public homepage and Places selection

All 24 tests in 13 suites passed. Production build passed with a 557.15 kB chunk warning. A simulated Places selection populated the name and address and required confirmation. Google production credentials were unavailable, so live predictions remain unverified.

## Local Maps preview

25 tests passed in 13 suites, including simulated Places selection with both key sources. Production build passed with a 558.36 kB chunk warning. Local HTML and TSX returned HTTP 200. No live Google predictions or hosted changes verified by this run.
Local Maps retry change. All 26 tests passed across 13 suites including simulated denial, retained input, retry and selection. Build passed with a 559.99 kB chunk warning. Live Google results remain unverified.

## Society identity and no-card address search

All 27 tests across 13 suites passed including two societies, three roles, cross-society profile rejection, a named announcement and simulated Geoapify selection. Production build passed with a 562.65 kB bundle warning. Geoapify returned a result for a fictional query using the Pages origin. The Google demo selected name and address successfully per user report. Verified the production target and applied only 20261219000100_identity.sql. No signed-in production member data was used in tests. Search coverage varies by provider.

## Live Pages registration and author verification (3937e78)

Headless Chrome used one isolated, preconfirmed fictional account on the deployed site. The app required initial password setup. After a test harness attempted to edit the read-only verified email, the disposable credential was reset via the admin API and the test resumed with normal password sign-in. No email delivery was tested.

- Selecting a live Geoapify result populated both editable fields exactly. Replaced both with fictional values before registration.
- Created one wing with two flats. The admin saved Secretary and A · 102. The assigned flat and name persisted after reload, and Society details listed the name, position and flat.
- Published a fictional notice. The author name and admin role appeared after a reload on Announcements and on Home.
- Signed out. The isolated test records remain. No real member workspace was modified. No separate resident session was tested.

## Live resident invitation follow-up

The disposable test admin issued one member invitation for A · 101 via member_desk and send-invitation. The service reported success. Before verification the password requirement remained active, with no membership or assigned unit. Inbox delivery, the first screen and post-login resident view remain unconfirmed. The existing notice carries Test Author and admin. All 27 regression tests and the build passed with the existing chunk-size warning.

## Household and announcement changes

All 29 tests in 13 suites passed after extending the wing test fixture to handle the household query. The build succeeded with a 565.33 kB chunk warning. Tested names-only assignment, category selection, household counts, role isolation, cross-society rejection and forged flat rejection. Applied 20261219000200_households to the verified production target. The existing fictional notice resolved to Test Author, A · 102. The separate resident invitation remained unverified at last check.

## Midnight blue and teal homepage

All 31 tests across 13 suites passed. The app and standalone demo built successfully. Vite flagged the 570.11 kB JS chunk. Headless Chrome exercised all nine service dialogs at 1366, 390 and 320 CSS pixels, including Escape, outside click, close button, focus restoration, footer links and horizontal fit. Local checks used fictional contacts. Reviewed desktop and mobile homepage screenshots. Authenticated pages were not manually retested.

## Dashboard and Android v1

All 32 regression tests passed after limiting the service-card count to the catalogue. Web production build passed with a 572.37 kB JS chunk warning. Mocked Chrome workspace checks passed at 320, 390, 1366 and 3200 pixels, including routes, posting, installation options and dashboard bounds. Reviewed the desktop and mobile screenshots. Android build tools 36 verified the APK with v2 and v3 signatures, min SDK 26 and target SDK 36. No physical Android installation or emulator test performed.

### Resident directory, counts and announcement languages
- npm test -- --maxWorkers=2 --testTimeout=30000 passed 37 tests across 14 files after two dashboard tests exceeded the default five seconds. Includes fictional two-society permissions, role and negative cases, categories, resident updates, nameplates, language switching, authored notices and simulated device translation.
- npm run build and npm run demo passed. Vite warned about the main app bundle exceeding 500 kB. Actual device model installation and language quality were not verified. Personal names and supplied files retain their original content.
- Verified the linked SocietyShield production target and applied only 20261219000300_resident_directory.sql. No seed data applied.
- Local headless Chrome passed at widths 320, 390, 1366 and 3200 with fictional intercepted responses. Verified publishing with an authored Hindi version, changing language, returning to the home feed, nameplates, navigation and layout.

### Pilot checks and Android 1.1
- Verified the deployed workspace with isolated fictional admin and member logins. Provisioned accounts and an invitation via API without email. The member changed the household count, reloaded and the admin read the new count. Both views showed the names in their assigned flat rows. Both displayed the authored Hindi and Marathi titles and bodies for an English notice. Early browser locator waits timed out. Checking actual rendered sections passed.
- npm run build succeeded with a bundle size warning. npm test -- --maxWorkers=2 --testTimeout=60000 passed 38 tests across 14 suites including the install control and two-society policy checks.
- Android SDK build and APK signature verification succeeded. The signing certificate matched v1.0. No Android system image or physical phone was available for runtime testing. WebView back handling, PDF pickers, app session persistence and mobile language packs still need device checks.
- Published Android 1.1 digest matched the signed local binary and Pages deployment succeeded. An English-only live notice translated to Hindi on the desktop admin account after enabling Chrome component downloads. Marathi was still translating at the 120-second check. Automatic member translation remains unverified. Use authored versions for reliable pilot coverage.
- After the approved pilot reset, a fresh read-only inventory confirmed zero rows across all 25 application tables, zero accounts, identities, sessions, refresh tokens and stored objects. This check covers the live database and storage, excluding provider backups and logs.

### Notifications, agreement renewals and community chat
- npm test passed the 38 existing tests including the extended two-society role and policy fixture. Three additional logo, chat route and expiry tests passed separately. npm run build passed with a bundle size warning. GitHub Pages build and deployment succeeded.
- Live test with fictional accounts and API-provisioned invitations confirmed both sides could see the agreement, the tenant could submit an attendance vote for three, and the logo returned to the dashboard. Verified preference filtering, vote changes and cross-society denials in the PostgreSQL fixture. Two scheduler runs yielded one reminder per participant on the test lease.
- In an isolated Chrome profile, granted permission, enabled Web Push, closed the page, posted as the owner, and observed the notification through the service worker. The author was excluded. Opening the in-app notification link reached the announcement and marked it read. OS-level tapping and a fully terminated browser were not exercised.
- Android 1.2 APK signature and published digest verified. The device polling RPC returned the intended alert while the page was closed. No attached Android target or emulator was available. Firebase project permission was denied, so mobile background checks use JobScheduler and have no immediate delivery guarantee.
- Removed the isolated society and fictional users and verified zero test leases, messages, alerts, pending deliveries and test accounts. No private identifiers or signing credentials are recorded here.

### Android 1.3 and Firebase Cloud Messaging
- Verified the approved Firebase project and Android application registration. The deployed worker authenticated as the send-only sender. Firebase accepted the validation-only request with HTTP 200. No resident message was sent by the probe.
- npm test -- --maxWorkers=2 --testTimeout=90000 passed 41 tests across 15 files. The database test registered a synthetic Android device, rejected an invalid device, rotated the registration, exercised immediate dispatch, simulated an expired token and verified the fallback. npm run build succeeded with the existing bundle-size warning.
- Gradle release build completed and the signature verified under APK schemes v2 and v3. Inspected the packaged receiver, client app ID and POST_NOTIFICATIONS. No attached Android target or installed emulator was available. A physical closed-app delivery and notification tap still require testing.

## Android 1.4 and rental agreements

Production build passed with a bundle size warning. All 41 tests across 15 files passed, including fictional multi-society policy checks, rental access, overdue alerts and chat. Android signed build verified locally. Device delivery, sound and lock-screen display need a real phone. The mail script passed local link checks for three templates. Inbox placement remains unverified.
