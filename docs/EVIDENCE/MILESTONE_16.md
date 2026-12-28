# Milestone 16 — Domestic staff and SOS

The database test initially caught an ambiguous responder name. The build caught a missing icon import. After the corrections npm run build passed with a Vite bundle-size warning. The full local test suite covering milestones 15 and 16 passed 66 tests in 26 files.

Fictional scenarios included household assignment, admin approval, committee privacy, restricted guards, duplicate arrivals, departure, removal, private contacts, duplicate SOS prevention, cross-society rejection, acknowledgement, closure and both module switches. Mocked screen tests checked the dial link, explicit SOS confirmation and guard controls.

The production migration was applied. Read-only checks confirmed no direct authenticated reads on the four private tables and no anonymous RPC execution. No real emergency, phone call, household record, staff assignment, device notification or physical guard-device test was performed. An open guard desk polls for incidents. Delivery cannot be guaranteed.
