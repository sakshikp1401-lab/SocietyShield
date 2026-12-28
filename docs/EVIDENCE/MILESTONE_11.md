# Milestone 11 — Society operations

28 December 2026

- npm run build passed with a Vite size warning for the main JavaScript bundle.
- npm test -- --maxWorkers=2 --testTimeout=150000 passed 56 tests in 21 files locally.
- Fictional database fixtures covered anonymous denial, unrelated society access, gate approval and arrival sequencing, committee billing denial, duplicate bills, required payment references, owner visibility, changing responses, meeting cancellation, restoration permissions and four module switches.
- React tests used mock responses to exercise member controls on each page.
- The linked dry run and deployment applied only the operations migration. Production privilege checks confirmed the three private tables deny direct authenticated reads and the RPC allows authenticated callers but denies guests.

No real resident records, payment transactions or device notifications were used for testing. The gate log is manual. Payments require admin confirmation and power updates require staff input. Existing Android builds can show generic notification labels.
