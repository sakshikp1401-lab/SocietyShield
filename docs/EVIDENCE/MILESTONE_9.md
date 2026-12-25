# Milestone 9 — Complaints and service requests

Local verification on 25 December 2026

- npm test -- --maxWorkers=2 --testTimeout=150000 passed all 49 tests across 19 files in the working tree.
- npm run build passed TypeScript and Vite. Vite warned that the main bundle exceeded 500 kB.
- Fictional PGlite fixtures covered cross-society isolation, anonymous denial, unrelated residents, administrator assignment, committee access and reassignment, resolution notes, reporter reopening, history, malformed image rejection, private photo retrieval, safe alerts and independent module settings.
- React tests exercised administrator, committee and resident actions with mocked RPC responses.
- Supabase dry run identified only 20261223000300_complaints.sql.

Limitations include no physical phone or real push delivery test, no production user records created for testing and no camera upload test. The database checks JPEG boundaries and size. It does not scan image contents. Existing Android builds can use the web module but may show the default notification label.

Production applied the single migration. A read-only privilege check confirmed no direct authenticated ticket or image reads, no anonymous RPC access and authenticated RPC execution.
