# Milestone 12 — Society accounts

28 December 2026

- The local working tree passed npm test -- --maxWorkers=2 --testTimeout=150000 with 59 tests in 22 files. npm run build passed with a Vite main bundle size warning.
- Fictional PostgreSQL fixtures covered multiple societies, anonymous denial, committee and member restrictions, administrator writes, platform controls, automatic paid bill inclusion, monthly and annual budgets, void history, duplicate references and aggregate privacy.
- Mocked React tests checked monthly budget submission, the receipt print surface and a summary CSV without receipt references.
- The verified Supabase project applied only 20261228000100_accounts.sql. Read-only privilege checks denied direct authenticated reads of both tables and anonymous execution of the RPC. Authenticated callers can use the RPC.

No live accounting transactions were created. Browser PDF output and physical Android printing were not tested. The report tracks cash flow and does not reconcile bank accounts.
