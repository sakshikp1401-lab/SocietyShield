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
