# Verification · 15 December 2026

Windows, Node 24.14.1, npm 11.11.0. Vitest 5.1.2 ran two tests across two files. Both passed.

- tests/policies.test.ts applies the foundation migration in PGlite with mocked auth.uid and three fictional identities. Checks workspace filtering, per-society roles, cross-society references, admin inserts, protected history and anonymous denial.
- tests/ui.test.tsx opens and exits the fictional preview in jsdom.
- npm run build passed TypeScript checking and Vite 8.4.3 production bundling.

Still to verify separately — hosted Auth and PostgREST integration, email delivery, browser layout and CI. No production data used.
