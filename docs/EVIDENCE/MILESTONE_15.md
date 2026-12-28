# Milestone 15 — Amenities

The local policy and booking screen tests passed, as did npm run build with a bundle-size warning. Fictional tests covered admin controls, staff and member privacy, cross-society rejection, capacity, time limits, overlapping and adjacent reservations, cancellation, a paused venue and the Super Admin switch. No concurrent load test or real resident booking was performed.

Production applied only the amenities migration. Direct authenticated reads of both tables and anonymous RPC access were denied. The authenticated RPC is available.
