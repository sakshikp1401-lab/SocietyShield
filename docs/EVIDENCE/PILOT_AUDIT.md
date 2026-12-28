# SocietyShield product readiness review

Scope covers the public site, responsive authenticated workspace, Android distribution path, onboarding, operations and data isolation. This review combines source inspection, automated tests, read-only deployment metadata and fictional browser scenarios. It excludes independent penetration testing, legal certification, load testing and a physical device lab.

**Recommendation** Committee rehearsal first. Use the [pilot checklist](../PILOT.md) before enrolling residents. No real invitation, emergency call, payment, society edit or deletion was needed for this review.

## Findings and decisions

| Area | Evidence or risk | Action |
| --- | --- | --- |
| Discovery | Nine public tiles omitted major services. | Reorganised 19 service descriptions under four filters. Added entry guidance for representatives, residents and guards. |
| Account access | A membership request failure could strand users during startup. Prior Gmail invitations arrived in spam. | Added retry for initial membership errors and help in the footer. Verify inbox delivery and recovery on real devices before issuing batches. |
| Approval and directory | A first admin had to infer how to finish their profile, build wings, assign a flat and invite residents. | Show progress from profile, flat and membership records. Verify the first join with the admin. Check the actual nameplate against the society register. |
| Navigation | Long flat navigation obscured frequently used tasks on phones. | Group links and add mobile shortcuts respecting module availability. Check large text, keyboard and screen-reader navigation during the pilot. |
| Access and privacy | Read-only metadata on the linked SocietyShield project showed RLS enabled on 14 of 14 public tables and no direct authenticated SELECT on private tables. This does not validate every RPC, file policy or user session. | Require an offboarding drill including former tenant, owner and guard sessions. Verify file access and retention before real agreements. |
| Community | Chat, announcements, meetings, polls and requests carry personal information. Device translation support varies. | Use author-supplied translations for critical notices. Keep private documents out of announcements. Assign a committee moderator and escalation contact. |
| Daily operations | Parking, helpers, gate passes and amenities rely on correct unit assignments. SOS and utility notifications depend on people, connectivity and permissions. | Walk through visitor expiry, staff attendance, booking overlap and parking conflicts with sample data. Keep manual fallback. No live sensor or utility provider feed verified. |
| Finance | No payment merchants found. | Keep collection disabled. Reconcile sample bills, receipts, totals and ledger visibility before using real balances. |
| Redevelopment | Document versions, proposals, consent, progress and activity history support committee review. | Cross-check migrated records with signed originals. Do not rely on the app alone for legal approvals. |
| Delivery | Four active scheduled jobs and active send-invitation and deliver-alerts functions. These indicators do not prove delivery. | Check foreground, background, permission refusal, lock-screen privacy and logout on physical Android and desktop. Test invitation expiry and reset. |
| Release and recovery | Production dependency audit reported zero known vulnerabilities at scan time. Vite warns about the main bundle size. | Measure startup on a low-end phone before rollout. Split infrequently used modules in a follow-up. Rehearse file and database restoration. |

## Verification • 28 December 2026

- npm run build passed after the final mobile logo adjustment. Main application JS 829.92 kB minified, 234.23 kB gzip. npm run demo passed.
- npm test -- --maxWorkers=1 --testTimeout=180000 completed with 66 passing tests across 26 files, including PostgreSQL policy tests with two societies, admin, committee, member and negative cases. The new pilot file failed collection in Node due to document being unavailable. After adding its jsdom environment, npm test -- tests/pilot.test.tsx tests/services.test.tsx --maxWorkers=1 --testTimeout=60000 passed 12/12 including three new pilot cases. Combined coverage is 69 distinct passes, with nine overlapping service tests. No single post-fix full run. Includes the existing local recovery email test.
- Chrome on localhost with intercepted fictional data passed scripts/check-pages.cjs for admin at 390px and member at 320, 1366 and 3200px. Verified layout bounds, app download dialog, announcement posting and supplied Hindi translation, history and reload, profile, society, documents, redevelopment, utilities and the admin roster. Corrected stale family and guard fixtures and an ambiguous category selector. Reviewed desktop and mobile screenshots, fixed dashboard contrast and mobile logo sizing. These are viewport simulations.
- No production release, new APK, Supabase migration, delivery test or live account changes in this review. Check mobile startup, real permissions, approved registration and invitation with consenting participants before expansion.

## Release candidate 1.5
Pages build and 12 targeted tests passed. Android release 6 passed signature verification and matches the 1.4 signing certificate. APK SHA-256 BE1C3C4A7E5596367B69CBD80FFAE5CA184A5F847239E42843685F26D06E2366. Physical device installation still pending.
