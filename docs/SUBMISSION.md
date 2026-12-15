# SocietyShield | Build with Codex

**One-line pitch**
SocietyShield helps housing society members compare redevelopment offers, follow unanswered questions and check the evidence behind committee updates.

[Live judge demo](https://sakshikp1401-lab.github.io/SocietyShield/) · [Source](https://github.com/sakshikp1401-lab/SocietyShield) · [Setup](../README.md) · [Codex evidence](EVIDENCE/README.md) · [Offline copy](https://github.com/sakshikp1401-lab/SocietyShield/releases/download/v0.5.0/SocietyShield-demo.html)

## Submission description

Members of cooperative housing societies often have to reconstruct redevelopment decisions from messages, spreadsheets and changing documents. SocietyShield puts offers, dated progress, meeting records and document versions in one workspace. Residents can trace a missing guarantee to the source version, raise a question and distinguish reported progress from an independently documented result. Administrators can invite members by verified email and keep individual consent files restricted. A read-only snapshot shares progress counts without personal records.

The public tour uses fictional records and never connects to a private society. The full React and TypeScript application uses Supabase Auth, PostgreSQL policies and scoped database functions. Published versions preserve the original evidence behind a decision. Privileged database operators remain trusted.

## 30-second walkthrough

1. **0–8 seconds** — Cedar offers zero shifting allowance. Its guarantee is missing. The comparison preserves the difference.
2. **8–15 seconds** — Select Next. A member has already raised the guarantee question. The response is pending.
3. **15–22 seconds** — Open the two versions of the minutes. A request appears in the revision. The progress record still needs independent evidence.
4. **22–30 seconds** — The meeting has 53 approvals and 47 consent letters. Six files remain outstanding. Move physical attendance to 50 to see a shortfall despite unchanged total attendance.

## Rehearsal notes

- Use Next for the guided story. Any tab exits the tour. Start tour returns to the first step. The Marathi switch translates selected interface labels. The original records remain unchanged.
- The sample downloads are text illustrations. The signed-in vault accepts trusted PDFs up to 5 MiB. It does not scan for malware.
- The preliminary meeting example references [Maharashtra order, pages 3–4](https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf#page=3). It is an arithmetic illustration. No binding vote or legal certification is issued.
- Run the application locally with a fresh Supabase project for authenticated workflows. Invitations require manual sharing. Never supply passwords, personal records, service credentials or invitation details to the competition portal.
- If external access is unavailable, open SocietyShield-demo.html in Chrome. Source, WhatsApp and government links require internet access.

## What Codex contributed

Codex helped turn the blueprint into a staged plan, trace the preliminary decision to its source, write migrations and React screens, test isolated roles and design the evidence walkthrough. The [lifecycle log](EVIDENCE/LIFECYCLE_LOG.md) records instructions and implementation stages. The [testing log](EVIDENCE/TESTING_LOG.md) distinguishes live checks from simulations.
