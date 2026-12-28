# Milestone 10 — Parking and vehicles

25 December 2026

- npm test -- --maxWorkers=2 --testTimeout=150000 passed 52 tests in 20 files in the working tree.
- npm run build passed with a Vite warning about the main bundle exceeding 500 kB.
- The fictional PGlite scenarios exercised a tenant, committee member, society admin, platform operator and anonymous access across multiple societies. They checked duplicate plates, conflicting occupancy, a foreign flat, cross-society parking, visitor check-in and checkout, restricted vehicle visibility, an alert for the assigned household and independent module controls.
- Mocked React tests submitted a resident registration and staff visitor check-ins and checked which controls each role sees.
- The linked production dry run identified only 20261225000100_parking.sql.

No live resident records were created for testing. The tests checked database alerts, not physical device delivery. Existing Android builds can show a generic notification label. Space occupancy depends on manual arrivals and departures.

Production applied the migration. Read-only checks verified no direct authenticated reads of either parking table and no anonymous RPC execution. Authenticated callers have RPC execution.
