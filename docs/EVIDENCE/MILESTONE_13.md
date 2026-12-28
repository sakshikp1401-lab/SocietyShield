# Milestone 13 — Bill reminders and payment preparation

28 December 2026. The local working tree passed 61 tests in 23 files and npm run build with a bundle size warning. Fictional fixtures checked reminders, deduplication, owner eligibility, committee denial, competing offline payment rejection, amount validation and idempotent settlement. Unit tests checked signature validation and link classification.

Production applied only the payment migration. The reminder job schedule is 30 4 * * * UTC. Zero merchant rows exist. Authenticated clients cannot execute provider_payment. Checkout is off. The Edge Function is source only pending merchant setup. No gateway sandbox, UPI app, customer payment, scheduled device delivery or live webhook was tested.
