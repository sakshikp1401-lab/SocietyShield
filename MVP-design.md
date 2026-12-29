# SocietyShield | Competition MVP

Both public entry points show Home for signed-out visitors. Authentication callbacks, status links and deep links take precedence. The society form uses an India-scoped Google Places widget when configured, then shows editable fields and confirmation. Manual input remains available if the widget fails.

The signed Supabase session must include password authentication in its authentication methods before society entry. Email verification may create a credential automatically and cannot prove password login. Scoped utility sources authenticate with independent gateway keys and submit observations. PostgreSQL derives the society and service from the digest, validates freshness and generates alerts on state changes. See [utility integration](docs/UTILITIES.md).

## Community workspace

Query-string navigation and history state support direct visits on GitHub Pages. Only the requested workspace view is mounted. The selected society is restored per account within the browser tab. Members may insert Notice rows with no attachments, deadlines or parent records. The database derives the role and snapshots the optional display name. Map edits require an administrator. Embed URLs are validated in the app and constrained in PostgreSQL. A saved Google Maps embed takes precedence over the optional key-based place map.

## Society services · 18 December 2026

Pages serves the React homepage at the root, the account flow at /app/ and the standalone tour at /demo/. Saving the first password ends the local setup session. On the next sign-in enter_workspace resolves invitations before the register or join choice. A new registration atomically stores the confirmed address and creates the administrator membership.

Society roles control permissions independently of the residency record. Admins mark rental eligibility. Tenant invitations inherit the current unit and member role server-side. A sponsorship check protects delivery and acceptance. PostgreSQL limits redevelopment RPCs, stages and non-notice board entries to active societies. Documents and notices remain available to all societies. Service requests persist for operator review. Google search is optional. Staff notices remain separate from automatic alerts.

## Milestone 6 · 17 December 2026

Registration starts with email only. Supabase creates a session when the user opens the link. A private pending record tracks new accounts until a password change. The app shows only password setup and sign-out during onboarding. PostgreSQL also enforces this before society creation or invitation acceptance.

After member_desk saves an invitation, the browser sends only its ID and society ID to send-invitation. The function uses the caller JWT to fetch an admin-authorized recipient with a one-minute cooldown. Supabase Auth sends an invite or an existing-account sign-in link. The service credential stays in the function. The Auth callback creates a session for password setup. The app waits for enter_workspace before loading the workspace. PostgreSQL blocks acceptance without a verified matching address and password. Acceptance and unit linking share one transaction. A single pending invitation can be matched without a link ID. Multiple unmatched invitations require a choice.

Supabase Auth handles email confirmation, password login and recovery. The SDK persists and refreshes sessions in the same browser. Recovery links return to the application and open the password editor. Existing members can set a password in an active session. PostgreSQL membership policies continue to control society access. Custom SMTP belongs in hosted Auth settings only.

The static competition demo and authenticated application use distinct entry points on the same Pages site. Only the app receives public Supabase configuration. Auth callbacks, invitation text and snapshot URLs follow the Vite deployment base. The language preference is local to the browser.

Wings reuse the existing buildings table. The admin-only setup_wings transaction inserts all requested wings and flats together. Membership acceptance links the invited unit, and assign_unit moves an active member to another existing flat in the same society. The member_units table references scoped memberships and flats. Row policies restrict assignment reads to the subject and society administrator. Committee privileges alone do not permit assignment. Audit triggers record changes. Existing invitations retain their original unit as historical context.

Revised 15 December 2026 for GeeksforGeeks Build with Codex. This section supersedes the original plan below. Personal submission target is 2 January 2027 IST. Official cutoff time and rules remain unverified. Planning only.

## Proposed delivery calendar (IST)

| Dates | Exit criteria |
|---|---|
| 15–18 Dec | Approve scope, start evidence log and CI, test three roles and two isolated fictional societies. |
| 19–22 Dec | Demonstrate a delayed milestone, versioned evidence, access checks and append-only history. |
| 23–26 Dec | Compare three offers, answer a member query and test consent privacy and attendance boundaries. |
| 27–29 Dec | Finish Promise vs Progress, basic notices, Marathi labels and sharing. Freeze features on 29 Dec. |
| 30–31 Dec | Deploy, rehearse demo, test fresh checkout and review repository for secrets. Finish evidence pack. |
| 1 Jan 2027 | Aim to submit and save confirmation. |
| 2 Jan 2027 | Personal deadline and contingency only, subject to actual portal availability. |

If time slips, defer external sharing first and keep a copyable redacted summary. Protect isolation, evidence integrity, test coverage and release rehearsal. Review each milestone before proceeding.

## First 30 seconds

Open fictional Sahyadri Gardens CHS directly on redevelopment. Show a delayed tender review, three fictional offers and one unanswered question about a missing guarantee. Open the comparison, follow a term to its source version and show how a correction remains visible in the activity history. Switch to the aggregate consent panel. Use fictional data throughout.

## Delivery sequence

1. Set up React, TypeScript, Vite, Tailwind, Supabase Auth and PostgreSQL migrations. Admin manages workspace, buildings, wings, flats and members. Committee maintains project records. Members see published material, their own records and permitted discussions. Test two societies and all three roles.
2. Build a source-linked timeline and private versioned PDF vault. Capture activity from the first write. Each milestone records expected and actual dates, status, delay reason, source clause and evidence. Map each procedure to the applicable project route and review it before enabling it.
3. Compare three proposals by area, rent, corpus, shifting costs, duration and guarantees. Preserve units and distinguish missing terms from zero. Link terms to document versions. Never rank a winner. Add assigned questions, responses and explicit publication approval.
4. Record meeting participation and consent evidence separately. Compare offers, contractual commitments, reported progress and independently verified outcomes with dated evidence. Expose a redacted activity view.
5. Add notices, English and Marathi redevelopment screens, revocable expiring read-only summaries and WhatsApp-ready text previews. Share only explicitly published fields. Exclude names, individual decisions, private documents and contact information. Exported copies cannot be revoked.

## Procedure check

[Maharashtra order सगृयो-2026/प्र.क्र.108/14-स, 30 September 2026, pages 3–4](https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf#page=3)

For the preliminary redevelopment decision, snapshot total membership at the meeting, independent of flat and app account counts. Track physical attendance, eligible video attendance and approvals separately. For 100 members show 67 quorum, 51 physically present and 51 approvals from attendees. Test 50 physical plus 17 eligible remote with 51 approvals as a physical attendance shortfall. Missing inputs remain unknown. Consent files never count as votes. No automated legal certification. Other stages still need clause review.

## Architecture and data changes

Use Supabase Auth directly with PostgreSQL RLS as the primary authorisation boundary, including private Storage policies. No custom sessions, parallel FastAPI permissions or Alembic. Use Supabase SQL migrations and restricted transactional functions for privileged writes. Reserve FastAPI for later specialised processing. Never put privileged keys in the client.

Keep scoped memberships, properties and invitations. Add projects, procedure_versions, milestones, milestone_events, documents, document_versions, document_grants, proposals, proposal_terms, queries, responses, meeting_snapshots, attendance, approval_records, consent_records, commitments, progress_updates, notices, share_snapshots and audit_events. Enforce same-society composite references and project scope. Limit individual evidence to authorised reviewers and the subject. Publish aggregates only.

Database triggers append actor, time, action and object/version references in the write transaction. Deny direct client insertion, editing, deletion and truncation of audit rows. Corrections append new events. Test blocked rewrites and rollback. This protects against application users. Privileged database operators remain trusted. Stronger immutability needs independent write-once retention.

## Submission gates

Prepare AGENTS.md, a public-safe Git history, tests and CI from setup. Record actual prompts, model identifiers when known, capabilities, changes, failures, test results and screenshots in docs/EVIDENCE. Use Vitest and React Testing Library plus database and Storage policy tests. Check clean setup from README, fictional seeds, secret exclusions and a live demo with runnable fallback. Confirm the official release requirement because the supplied notes differ on whether hosting is mandatory.

Future scope includes parking, rental agreements, complaints, billing, additional roles, IoT and advanced AI.

---

# Archived original proposal | Superseded

Status — Proposed, 15 December 2026. No implementation or infrastructure provisioned.

## Release boundary

The first pilot should let two societies independently register, invite members, publish targeted notices, resolve private complaints, schedule meetings and share approved files. One person can use the same account in both societies with different permissions. All MVP screens use responsive English layouts, keyboard navigation, legible type, text status labels and local dates. Keep interface strings separate for later translation.

### Gaps and proposed decisions

| Open issue | Proposed rule for the pilot |
|---|---|
| Registration could let someone claim another society | Create a private pending workspace. Allow setup only. A platform operator checks registration details and a designated contact manually before enabling invitations or publication. Record reviewer, time and reason. This is an internal onboarding check. Provide a duplicate claim review path. Never merge on name alone. |
| A user role alone cannot express ownership across flats or societies | Separate login identity, society membership, staff roles and dated flat relationships. Derive owner and tenant access from current relationships. Require an explicit workspace selection. |
| Tenant onboarding appears in two phases | Include start, end and immediate access revocation in the foundation. Defer agreement files, review, grace periods and reminders. Ending one tenancy preserves independent access through other active relationships. |
| Family, security and consultant roles have unclear permissions | Pilot only admin, committee, owner and tenant. Deny unsupported roles. Defer delegated invitations, security access and time-limited consultant sharing until their scopes are defined. |
| Directory visibility conflicts with personal privacy | Only admins manage the full roster. Committee sees the minimum details needed for assignments. Residents see their own profile and linked units. No searchable resident contact list. |
| Private complaints could leak through attachments or notifications | Only the reporter and authorised admin or committee reviewers can open a ticket. Private means hidden from other residents, including household members. Show this audience before submission. No complaint attachments in the pilot. |
| Notice targeting and historical visibility are unspecified | Snapshot recipients at publication and recheck current eligibility on every read. New members receive future notices only. Archive expired notices for staff. Acknowledgement is separate from opening. |
| Meeting records and legal decisions are different workflows | Schedule, invite and publish approved minutes. Defer attendance, polls, resolutions and consent. No statutory voting or legal validity claims. |
| Retention and recovery have no defined targets | Approve retention by record class, backup expiry and recovery objectives before live use. Start with a reviewed manual deletion process. Archive and deactivation do not count as erasure. |

## Application architecture

Use one repository and one modular FastAPI service. This keeps permission checks, audit events and business updates in the same transaction without operating multiple services.

- **web/** — React, TypeScript, Vite and Tailwind for reusable accessible forms and dashboards. Serve static assets and proxy /api/v1 on the same origin. Use a workspace selector and clear cached queries on logout or workspace change.
- **api/app/** — FastAPI with Pydantic input and response models, SQLAlchemy and psycopg. Organise by identity, societies, properties, memberships, notices, complaints, meetings, documents and notifications. Route handlers validate input, services enforce actions and repositories issue scoped queries. Return consistent field errors and request IDs. Hide inaccessible record existence.
- **Identity** — Supabase Auth for password handling, email verification, recovery and MFA. FastAPI mediates sign-in. Keep refresh credentials encrypted server-side and issue an opaque, rotating Secure, HttpOnly, SameSite cookie. Check session expiry, revocation and active membership on every request. Validate origin and CSRF tokens for changes. Require MFA for privileged accounts before live use. Rate-limit login, recovery and invitation attempts.
- **api/migrations/** — Alembic owns application tables, constraints, indexes and PostgreSQL row-level security policies. PostgreSQL supports relational integrity and a second isolation boundary. Keep application tables outside public data APIs. Use a separate migration owner and a restricted runtime role without ownership or RLS bypass.
- **Files** — Supabase Storage private bucket behind authenticated API streaming for pilot-sized PDFs. Generate opaque object keys. Check size, actual format and scan in quarantine before release. Authorise every download against the parent audience. Log downloads. Keep storage credentials server-side.
- **Delivery** — In-app inbox plus email for account and invitation flows. Use a database outbox and a scheduled worker from the same codebase for retryable delivery. Send links with minimal content. Recheck access before dispatch. Defer routine activity emails. Use local Supabase, a mail catcher and PostgreSQL for development. Estimate hosting, storage, mail and backup costs before pilot deployment.
- **Operations** — Use TLS, encrypted database, object and backup storage, managed secrets and redacted logs. Back up identity, database and files consistently. Restore into an isolated environment and test access before launch. Keep staging separate from production. No real resident records in development.

## Proposed relational model

UUID primary keys, UTC timestamps and foreign keys throughout. Display in Asia/Kolkata by default. Use local calendar dates for occupancy. Every society-owned row has a required society_id. Each scoped parent exposes a unique (society_id, id) pair. Child references include both columns, including actor and assignee references. Scope unique business identifiers to their parent. Index foreign keys and common society/status/date filters.

| Tables | Key fields and constraints |
|---|---|
| profiles, sessions | Global Auth subject, display name, locale. Session token digest, subject, encrypted provider credentials, expiry, revoked_at. Keep verified email in identity service. |
| societies, verification_reviews | Unique public code, name, address, registration authority and number, contact, timezone, verification state. Append reviewer decisions. Code gives no access. |
| buildings, wings, flats | Unique building code per society, wing code per building, flat number per wing. Create a default wing for buildings without named wings. Archive referenced units. |
| memberships, staff_roles | Unique society and user pair, active or inactive state. Unique admin or committee grant per membership. Lock society row before removing admins to preserve a last active admin. |
| flat_relationships | Membership, flat, owner or tenant, valid_from, exclusive valid_until, ended_by. Check date order and exclude overlapping identical grants. Permit co-owners. |
| invitations, invitation_flats | Normalised recipient email, proposed staff grant or linked flats with relationship and dates, token digest, issuer, expiry, accepted_at, revoked_at. Pending invitations exist before accounts. |
| notices, notice_recipients | Author, title, body, audience, optional wing, publish and expiry time, acknowledgement flag. Unique notice and recipient pair with read_at and acknowledged_at. |
| complaints, complaint_events | Unique society ticket number, reporter, optional linked flat, category, description, status, assignee, resolution. Append actor, transition, message and time. No private staff notes in resident responses. |
| meetings, meeting_recipients | Organiser, title, agenda, venue, start and end, cancellation, invited membership. Validate time order. |
| documents, document_grants, notice_files, meeting_minutes | Category, title, opaque key, digest, size, scan state, uploader and publication date. Explicit member grants for standalone files. Attached files inherit one parent only. Minutes require recorded staff approval. |
| notifications, outbox | Recipient, event type, resource reference, read time, idempotency key. Delivery state, attempts and next retry. Never embed confidential bodies. |
| audit_events, retention_rules | Actor, action, object identifier, timestamp, request ID and minimal change metadata. Append-only for runtime. Record class, approved retention period and reviewer. |

### Access and workflow invariants

1. Registration after verified sign-in creates society, first admin membership and audit record atomically. Use a narrow bootstrap operation. Platform verification uses a separate restricted operator path with no routine resident access.
2. For each workspace transaction derive the actor from the session, validate the requested society against live membership and set transaction-local actor and society context. Force RLS with read and write checks. Deny missing context. Apply resource-level policies including ticket reporter and file audience. Test with the runtime role and reused connections. Scope exports, searches, counts, worker jobs and storage identically.
3. Admins alone configure buildings, assign staff and invite members. Require verified email match, unexpired single-use token and still-authorised issuer. Lock the invitation and create membership, grants and audit event atomically. Recheck dates on reads even if a scheduled job fails. Inactive membership overrides all grants.
4. Admins and committee publish notices, manage meetings, review complaints and publish documents. Owners and tenants can read targeted content, acknowledge notices, submit and track their own complaints. Admins can export authorised operational records. Residents can export their own records. Log exports and exclude secrets.
5. Tickets progress from Submitted to Acknowledged, Assigned, In Progress and Resolved. Require an active staff assignee and resolution details. Reporter can close or reopen a resolved ticket. Reopened tickets return to assignment. Reject stale or invalid transitions. Commit each change, history and relevant notifications together.

## Delivery and acceptance gates

Run migration and integration tests against real PostgreSQL, plus browser tests for each user journey. Pass each gate and obtain approval before the next major milestone.

| Gate | Deliverable and minimum evidence |
|---|---|
| 0 · Design | Approve release scope, access model and verification approach. |
| 1 · Identity and isolation | Repository, local setup, migrations, authentication, recovery, registration, verification and workspace switcher. Test fresh migration, rollback, duplicate registrations, revoked sessions and cross-society reads and writes. |
| 2 · Property and people | Building, wing and flat setup, invitations, roles, move-in and move-out. Test wrong email, invitation replay, co-owners, last admin protection and immediate loss of ended access. |
| 3 · Communication | Notices and inbox first, then complaints. Test wing boundaries, expiry, acknowledgement, private tickets, reopening and delivery retries. |
| 4 · Meetings and files | Scheduling, minutes, private PDF library, search, downloads and exports. Test rejected uploads, parent restrictions, revoked grants and audit completeness. |
| 5 · Pilot readiness | Role dashboards, mobile and keyboard checks, backup restore, retention review, security review, monitoring and deployment runbook. Run a two-society rehearsal with synthetic data. |

## Feature register

- **Completed** — Blueprint review and proposed architecture, logical schema and test gates. No application modules completed.
- **Pending** — Design approval and gates 1–5. Before live use name a verification operator, settle recovery and retention targets and confirm hosting and privacy requirements.
- **Next** — Rental agreements and reminders, parking, file version history, additional roles and calendar.
- **Later** — Redevelopment timeline, proposal comparison without automatic ranking, evidence-linked commitments, questions and review alerts. Then optional common-resource monitoring, AI, additional languages, billing and integrations.
The local Maps preview uses Place.searchByText after three characters and a 750 ms pause. Errors retain the query for retry. Production registration keeps the Google autocomplete widget.

## Society identity and address search

The Pages build uses Geoapify autocomplete when configured without a Google browser key. Searches are limited to India and begin after three characters and a pause. Geoapify receives the query. Manual entry and address confirmation remain available. The Google Demo Key stays local.

Society names for residents are scoped by membership. PostgreSQL verifies password session and role, derives announcement signatures, and resolves missing historical names from the original activity actor. Admins can select an existing flat for themselves and list their committee position without changing authorization. Members see administrator contact details within their society. The registration chooser is limited to accounts without memberships.

## Flat households and announcement bylines

Admins maintain one optional household type and headcount per society, wing and flat. PostgreSQL checks the society role and the composite flat reference. Household details stay out of public and member-visible activity. Assignment options display saved names only. Announcement categories use a validated array. The server snapshots the signed-in author's assigned wing and flat on new notices. Older notices use documented assignments at publication when available.

## Public catalogue and branding

The home, account and demo headers use the supplied PNG. The demo inlines it to remain portable. Each of the nine service cards opens a native modal dialog. Workspace styles take precedence over standalone project page widths. The public contact links use VITE_CONTACT_EMAIL and VITE_CONTACT_PHONE repository variables, with the phone supplied as ten Indian digits. These values are public in published builds.

## Installed clients

The hosted manifest, scoped navigation worker and install control support standalone browser installation. The worker supplies a connection error page for failed app navigations and does not cache API results or session data. Android 1.1 uses a standalone WebView restricted to the hosted workspace path for main-frame navigation. External links use the system handler. The app has separate session storage, no native JavaScript interface and no broad file permissions. PDF import and export use system document pickers and an origin-targeted message channel for PDF bytes. The dashboard bounds the content and illustration independently of viewport width.

### Resident directory and multilingual community board
The database resolves the logged-in resident's assigned flat for my_household. Residents sharing a flat update one optional count. Household type remains an administrator field and can be unknown. flat_nameplates exposes only assigned names and flat coordinates within the caller's society. The directory refreshes on return and every 30 seconds while open.

Notice authors select the original language and may supply additional title and body pairs. The reader prefers authored text, then tries the browser's on-device translator. The original remains available. No translation service receives resident text. Older notices use a script and vocabulary heuristic. Interface labels are translated locally while stored enum values remain stable. The home feed shows three recent posts once each. The announcements board groups posts under every selected category.

### Community chat and notifications
The signed-in logo returns to the workspace home. Chat has its own page, separate from notices and statutory meetings. A society-scoped RPC returns the newest 50 threads, replies and anonymous response counts with an own-response marker. Each resident has one current reaction and one vote per post. Attendance totals sum people on Yes votes. Chat refreshes every 12 seconds while visible.

Database triggers create inbox rows for matching non-author members. Membership foreign keys remove access when a membership ends. Browser devices opt into Web Push. The minute scheduler dispatches queued jobs in batches of 30 with bounded retries through an Edge Function protected by a database-generated dispatcher key. Only routing IDs and event type go to the device. Opening content requires a signed-in password session and society membership. Android 1.2 uses a persisted JobScheduler job and an opaque device capability for unread routing IDs. There is no Firebase dependency. Android timing depends on network availability and battery controls.

Leases are scoped to assigned tenants. The tenant, assigned owner marked rented and admins can manage dates. The signed agreement's confirmed expiry controls reminders. At 09:00 India time a daily job selects the nearest due milestone in the 30, 7, 1 and 0 day windows, with a unique delivery per recipient and milestone. Moving the tenant or changing occupancy invalidates the schedule. Private chat and rental data must remain outside public status links.

### Android 1.3 delivery
The Android app registers a Firebase Messaging token from societyshield-webapp only after local device opt-in. Existing Android 1.2 installs opt in by upgrading and reopening if previously enabled. Device registration uses the existing opaque alert_poll capability. Token refresh, re-registration and cascade on disconnect keep a single mapping. After new inbox rows, the statement trigger queues opted-in phones and requests immediate dispatch. The existing minute scheduler retries failed attempts and drains additional batches of 30. The server-only SS_FCM_SENDER secret is a base64 service account credential scoped to cloudmessaging.messages.create. A high-priority data message signals sync only. The app checks current unread IDs before notifying and deduplicates with the periodic job. Chrome Web Push, authentication and Maps stay independent. The protected x-fcm-check validation path sends only a validate_only request to Google.

## Chat notifications and rental agreements

The database creates alerts per recipient. Firebase wakes Android to fetch previews. Desktop notifications may show message text. Rental PDFs live in private database storage. Only the tenant, assigned renting owner and society admin can read them. Committee members can approve an extension without reading the document. New tenant entry requires a file or a valid extension. Expired extensions trigger weekly reminders and preserve membership.

## Milestone 7 · Platform administration

The private platform_admins table references verified Auth user IDs. Provision and revoke individual rows only through trusted database operations. A recreated account does not inherit privileges by email. The platform_access RPC returns only the caller's entitlement and latest application. platform_manage requires a password session and a provisioned ID. It lists pending applicants, society names and addresses, membership and flat counts, module flags and open service requests. It grants no society membership or access to private content.

New registrations queue in private.registrations. Approval locks the request and creates the society and applicant admin membership atomically. A declined applicant sees the reason and can submit again. Existing societies stay active. The platform log records the actor, target, action and time. Membership totals count memberships across societies.

Announcements use a restrictive board policy. Chat and PDF procedures check the society flag before delegating to private implementations. Vault metadata uses restrictive RLS. Turning off redevelopment revokes existing public status links. Sensor activation controls water telemetry and requires a configured device. Core services, historical audit records, previously delivered alerts and downloaded files remain available. Refresh a workspace to reflect navigation changes.

## Milestone 8 · Family membership and contacts

Resident owners and tenants with assigned units may request individual accounts for adult relatives. A society admin must review the request before the existing invitation worker sends email. The server derives the building and flat from the host and fixes the role to member. A family invitation creates no owner, tenant, agreement or committee privileges. It does not alter the household headcount. Nameplates use the existing flat directory.

Outstanding requests close on reassignment, unassignment or a switch to rented-out ownership. Joined relatives are independent society members. An admin should review existing assignments when a family moves. Family accounts intended for adults rely on the applicant and administrator to confirm eligibility.

Optional contact cards are scoped to a society and readable by their owner and society administrators. Submitting empty fields removes the card. Contact numbers and relationship details stay out of the family activity event. The invitation system retains its existing admin audit records.

## Milestone 9 — Complaints and service requests

Each society starts with complaints enabled. The platform operator can switch the module off per society while preserving records. The complaint_desk RPC checks membership, password readiness and module availability. A reporter, society administrator or assigned committee member can read the ticket and its history. Only administrators assign work. Administrators and assigned committee members can start or resolve it. Resolution and reopening require notes, and only the reporter reopens a ticket.

A request can include one photo. The client converts it to JPEG, resizing to at most 1600 pixels on the long side. Private Postgres storage keeps the image and ticket in one transaction with a 2 MiB image limit. The list omits photos and descriptions. Event updates lock the ticket and use the existing alert queue with a separate Complaints preference. Saved category selections are preserved. Complaint alerts omit free text and images. This workflow is separate from platform service activation requests.

## Milestone 10 — Parking and vehicles

Parking starts enabled per society and can be suspended through platform_manage. The parking_desk RPC checks membership, password readiness, society configuration and permissions. The private tables have RLS enabled and no direct client grants. Allocations link a resident space to a wing and flat. Arrival and departure are manual. Partial unique indexes enforce one active plate and one active vehicle per space per society. The database locks the space during allocation and check-in. Moving flats retires the former vehicle registrations.

Residents including tenants register their own two-wheelers and four-wheelers against their current flat. Residents see their own registrations. Admins see resident registrations and allocate spaces. Admins and committee members can check visitors in and out against a host flat. The visitor view shows active visits and the last seven days of departures. Historical entries remain in the private database.

Issue reports send a predefined reason and space label to admins and the affected flat, excluding the sender. No plate or phone number goes in the alert. Saved alert preferences are preserved. Users with existing category selections can opt into Parking. Longer investigations can use a separate complaint.

## Milestone 11 — Society operations

Four independent feature switches protect gate entry, maintenance billing, meetings and outage reports. The society_ops RPC checks the selected society and module, verified sign-in and current membership. Private records and history have no direct client grants. Row locks serialize state changes. Alerts omit names, financial amounts, receipt references and visitor information. Visitors and Bills are new categories. Meetings use Event and electricity uses MSEB.

Admins and committee act as gate staff. A current resident assigned to the destination flat can approve or deny a visit unless marked as a renting owner. Staff record arrival within 30 minutes of the request and departure afterward. Parking visits remain separate. No automatic gate hardware control is included.

Billing is manual and per flat. Only society administrators issue bills, cancel unpaid charges or record full payments with a reference. Current assigned owners and admins can view the flat's bills including earlier records. Meetings allow one editable response per account until the meeting starts. Only totals and the viewer's own response are shown. Staff outage reports have an estimated restoration time and remain open until staff confirm restoration or cancel. These reports are independent of optional provider telemetry.

## Milestone 12 — Society accounts

The accounts_enabled switch controls a password-protected society_accounts RPC. Private cash entries and monthly spending plans have RLS enabled with no client grants. Admins record non-maintenance income, expenses and budget revisions. Each live manual reference must be unique within a society, ignoring case. A void retains the entry, actor, time and reason and removes its value from totals. Corrections restate the original period. The latest budget revision per month and category applies.

Reports use cash movements in INR. A maintenance bill contributes once on its first Paid history date in Asia/Kolkata. Billing remains the source of truth. Disabling billing preserves income totals but suppresses receipts and payment references. All members can see category totals. Only society admins can see the ledger. Maintenance receipts follow the existing admin and current assigned owner policy. CSV includes summary data only. Print mode isolates a selected report or receipt.

Monthly reports cover calendar months. Annual mode covers the April–March year containing the selected month. Net cash flow is income minus expenses in that period. No opening balances, bank reconciliation or payment processing are included.

## Milestone 13 — Payment reminders and optional checkout

The daily bill job deduplicates reminders by bill and date. It sends minimal notifications only to assigned owners with Bills enabled for unpaid bills in societies with billing active. The job uses India time.

Collection defaults off. One server-side Razorpay merchant maps to one society, with a second private database allowlist. The owner endpoint verifies the caller and reads the amount from the locked bill. The service-only reservation blocks competing offline settlement. The hosted standard link lets Razorpay present eligible methods, including UPI where supported. A signed raw-body webhook or an authenticated owner recheck retrieves the authoritative link and verifies its identity, currency and full amount. Settlement reuses the existing Paid history, alerts and receipt report once. No client success redirect marks a bill paid.

Before any launch, test in a separate environment. Deploy maintenance-payment with gateway JWT checks disabled for webhooks only after reviewing its independent signature and user verification. Store SS_MERCHANT_SID, SS_RZP_KEY, SS_RZP_SECRET and SS_RZP_WEBHOOK as server secrets. Subscribe to payment_link.paid, payment_link.cancelled and payment_link.expired. Enable only the matching society in private.payment_merchants after merchant verification. Reconcile uncertain reservations with the merchant dashboard before clearing them. Refunds, disputes and multiple merchant routing require additional work.

## Milestone 14 — Restricted guard accounts

Guard duty is independent of public.memberships. A society admin creates an email-bound 24-hour activation code. A dedicated verified account with no society memberships or platform entitlement can claim one guard assignment. Guard duty authorizes gate operations only. The gate switch disables the desk, and revocation ends access on the next request. The ordinary visitor queue limits guard visibility to the previous 24 hours plus guests still inside. Guards cannot approve pending entry requests.

Residents can issue a separate 24-hour visitor QR pass. The code is a bearer credential. Verification checks the society, current home assignment, resident status and expiry. Admission consumes the pass under a row lock and records entry in the existing visitor history. A pass does not verify a person's identity. Photo decoding runs locally. The alternate input accepts the same code.

The desk shows seven days of activity plus uncollected parcels. Older records remain private. Gate staff record parcels, while the destination household acknowledges receipt. Emergency broadcasts use Visitors alert preferences and are not guaranteed delivery. They do not contact emergency responders.

## Milestone 15 — Amenities

Each society can enable amenities independently. The amenity_desk RPC verifies a password session and membership. Admins create venues and pause new reservations without changing existing ones. A venue row lock serializes bookings. Times are same-day IST intervals with exclusive ends. Capacity is a party size limit and the entire venue is reserved. Members see occupied times only for other parties. Admins and bookers see booking details and may cancel before the start. The display includes 30 days of recent history.

## Milestone 16 — Domestic staff and resident safety

Separate helpers and safety flags extend platform_manage. The resident_services RPC checks password sessions, society membership or active gate duty, module status and the specific action. Staff assignments are per flat, not shared worker identities. Non-renting assigned households request access and see their own flat. Admins approve, add or remove assignments. Admins and active guards record visits. A unique partial index prevents simultaneous check-ins on one assignment. Close attendance before removal. The display covers 30 days for active assignments and one day for guards, including all open visits. Removed records stay private.

Each member can open one active SOS per society and supply a location. Only the sender and society responders see it. Admins, committee and active guards can acknowledge another person's request. The sender, assigned responder or admin can close it. The active safety panel refreshes every ten seconds when visible. Guards see active requests only. Closed incidents remain in the private table and appear for seven days to permitted members. The optional emergency number belongs to the member alone. No automatic calls or external emergency dispatch occur.

Staff and Safety notification categories use existing alerts. Stored preferences are preserved. No person name or location goes into the new preview summaries. Guards rely on the open desk rather than member notifications.

## Pilot readiness • application shell

Recovery sessions end locally after a password update. The verified email is carried to a fresh password login. A normal password change inside a signed-in profile retains the session. A supplied invitation identifier must be well formed. If the server returns neither a workspace nor a password or agreement step, the app explains the link is unavailable and requires an explicit choice before showing the current workspace. PostgreSQL remains authoritative for invitation acceptance.

The public catalogue groups services by task. It is informational. Society flags and role checks determine workspace navigation and PostgreSQL still authorises data access. Desktop sections and mobile shortcuts share the same page identifiers. Administrator setup progress is derived from the current identity, wing, unit and member responses. It stores no additional personal information. The initial membership read supports retry and discards stale society selection. The Android web view shares the web release. Native push and installation still require separate device checks. See [pilot procedure](docs/PILOT.md) and [review](docs/EVIDENCE/PILOT_AUDIT.md).
