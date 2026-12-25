# Milestone 8 · Family membership

Production build passed with a chunk size warning. The local suite passed 46 tests across 18 files. Fictional PostgreSQL tests cover role and society boundaries, approval, email eligibility, password-first entry, same-flat assignment, duplicate requests, contact deletion, rented-out owners and invalidation on moves. Component tests mock the invitation worker and verify approval and retry. No test invitation was sent to real residents.

The single family migration was deployed to the verified production project. Read-only privilege checks confirmed direct contact reads and request inserts are denied to authenticated clients. Anonymous execution is denied. The signed-in function verifies membership internally. Physical Android use and Gmail delivery for this feature remain unverified.
