# SocietyShield 1.5 live submission rehearsal
28 December 2026 • Pages revision 89733cd • Chrome and linked production Supabase

**Decision** Core demonstration usable with prepared accounts. Hold assurance of unattended onboarding until invitation reconciliation and recovery retests pass.

| Scenario | Result |
| --- | --- |
| Registration | Provisioned fictional verified applicant. Live address suggestion filled the address. Replaced it with fictional details. Submitted registration remained pending with no membership. Used a scoped database transaction for approval. Super Admin UI and public verification email excluded. |
| Admin | Created one wing with two flats, saved administrator name, position and own flat 102. Reload preserved assignment. Published announcement with visible byline. Added two further test flats via admin API. |
| Email | One real invitation to 101 returned HTTP 200 and sent true. Tester reported Inbox and successful login. Repeated production checks showed unverified account, no sign-in, unaccepted invite and no unit. No independent pass. Repeat with a new alias and compare project, recipient, redirect, timestamps and current session before cleanup. |
| Member | Additional test sign-ins used generated links without sending mail. Invitation initially allowed password setup only. Saving opened separate login with verified email locked. Automation tried filling that read-only field and stopped. Tested subsequent login separately. One test password was set through the admin API. Membership and flat 103 loaded automatically, nameplates included admin and active member. Count 3 persisted after reload. |
| Recovery | Reproduced second password setup after saving a recovery password. Signing out and entering the new password opened flat 104 automatically. App.tsx change completion only clears change state. Entry then sees a session without password authentication. Retest recovery separately from voluntary signed-in password changes. |
| Community | Admin created poll. Member voted and submitted repair request. Live API refused member resolution, allowed admin resolution and returned Resolved to reporter. Other member did not see the complaint. Sign-out removed workspace. |
| Access | Member denied admin roster API. Both roles denied platform management. Admin 19 destinations and member 18 opened without observed page exceptions or backend HTTP errors during desktop sweeps. This checks navigation, not all operations. Separate simulated viewport run timed out on login click. |
| Exclusions | No payment collection, emergency alerts, physical device push, private file uploads, full redevelopment lifecycle, cross-society live negative test or guard shifts. No release changes. |
| Cleanup | Removed isolated fixture and four accounts. Final scoped database query returned zero users, societies, registrations and invitations. No existing society data targeted. |

## Follow-up • 29 December 2026
Fixed the recovery transition to end the local session and return to verified-email login. Added an explicit unavailable state for unmatched, used or malformed links. No new server privileges. The mismatch reported for 101 remains unexplained. These changes do not prove delivery or acceptance for that mailbox.

The first run with shared test environments had two failures. Standard isolated npm test passed 73 tests across 28 files, including recovery retry, invitation handling, multiple societies, role policies and negative tests. npm run build passed with the existing bundle-size warning. No additional live sign-ins or emails were used after cleanup.
