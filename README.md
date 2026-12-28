# SocietyShield

For a local Google Maps Demo Key test, run `npm run dev -- --host 127.0.0.1` and open http://127.0.0.1:3000/maps-preview.html. Enter the key only on that page. The preview uses Google text search in the registration form with saving disabled. Reload to clear the key. Keep demo keys out of deployment settings.

Signed-out visitors at / and /app/ see the service catalogue. Use /app/?login=1 for login and /app/?join=1 for email signup. Returning signed-in users entering /app/ go to their workspace. The no-card search option uses the VITE_GEOAPIFY_KEY Actions variable restricted to the Pages origin. It sends typed searches to Geoapify and includes provider attribution. Leave the Google variable unset for this option. For Google production search, enable Maps JavaScript API, Places API (New) and Maps Embed API. Restrict the browser key to those APIs and https://sakshikp1401-lab.github.io/*, set the VITE_GOOGLE_MAPS_KEY repository variable and rerun the Pages workflow. Browser keys are visible to visitors. Never use a server credential.

The demo sign-in link returns to /app/. Email links allow password setup. Use your password to access the society. The workspace can accept water and electricity events from provisioned sources. See [Connecting a utility feed](docs/UTILITIES.md). No physical device or MSEDCL feed is provisioned.

**[Open the society workspace](https://sakshikp1401-lab.github.io/SocietyShield/app/)** · [Try the fictional tour](https://sakshikp1401-lab.github.io/SocietyShield/demo/)

## Workspace navigation

The sidebar becomes a menu on mobile. Pages use /app/?page= followed by home, announcements, documents, redevelopment, utilities, members (admin), society, profile or connect. Use My profile to set a display name for future notices and change your password. Home shows the three latest announcements. The community board shows the latest 50.

In Society details select Open Google Maps or Get directions. An admin can choose Share, Embed a map and Copy HTML in Google Maps, then paste it into Add a map to this page. The app extracts only Google's embed URL. The website-restricted VITE_GOOGLE_MAPS_KEY variable can also enable automatic place maps with Maps Embed API and registration suggestions with Maps JavaScript API and Places API (New). Keyed functionality needs the corresponding APIs enabled.

## Society services · 18 December 2026

[Homepage](https://sakshikp1401-lab.github.io/SocietyShield/) · [Email registration](https://sakshikp1401-lab.github.io/SocietyShield/app/?join=1)

Open the verification link, save a password and sign in again. A matching invitation opens the assigned society. Otherwise choose Register your society or Join a society. Join uses invitations to the verified address. Registration requires a confirmed address and gives the creator admin access. For autocomplete, configure the website-restricted Maps JavaScript and Places API (New) browser key in the GitHub Actions variable VITE_GOOGLE_MAPS_KEY and rebuild. Without it, search Maps separately and confirm the address manually.

Admin staff can assign flats and record owner or tenant status, a committee position and rental permission. An owner with a rented flat can invite a tenant only to that flat. Reassigning the owner or disabling rental permission cancels outstanding tenant invitations. Accepted tenants retain membership until separately managed. These records do not verify legal ownership.

All societies have announcements, documents and history. Every signed-in society member can post announcements including celebrations, events, water and electricity updates. The database records the author role and optional profile name. The board refreshes every minute while visible. Utility posts are manual. Automatic readings require a provisioned source. SocietyShield operators can review service_requests in Supabase, verify the society and update the corresponding societies.redevelopment or sensor_water flag with privileged access. Reload the workspace to see changes. Existing workspaces retain redevelopment. A new registration can declare an ongoing project.

## Milestone 6 · Wings, flat assignment and Hindi

To register, select Create account and enter your email. Open the verification link and set your password before entering the workspace. Existing accounts with passwords continue to use Sign in.

Select **Try wing & flat setup** on the sign-in page for a local preview without saving. In a signed-in workspace the wizard opens for the administrator when there are no wings. The same tool can add more wings later.

1. Choose the wing count. Use A, B, C or enter custom names. Clear **Same layout for every wing** to enter different layouts.
2. Enter floor count, flats per floor and the first residential floor number. Starting at 0 produces G01, G02 and so on. Starting at 1 produces 101, 102, then 201, 202. Each wing has a constant number of flats per floor. Use manual entry for unusual numbers.
3. Review the full preview before saving. Each batch supports 52 wings, 150 floors per wing, 99 flats per floor and 5,000 total flats. A duplicate name cancels the entire batch. Existing wings remain unchanged.
4. Select a wing and flat in **Flat directory**. Choose an existing member and click **Assign**, or invite a new member with the flat preselected. One person has one current flat per society. Several people may share a flat. A new assignment replaces that person's previous assignment in this society. These records do not establish ownership.

Select **हिन्दी** to switch languages. The browser remembers the selection when storage is available. Key screens and labels are translated. Evidence, entered records, some guidance, staff forms and server messages retain their original language.

The public demo at /demo/ runs without backend access. The separate app under /SocietyShield/app/ uses the VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY GitHub Actions variables. Configure the exact app URL including the trailing slash and http://localhost:3000/ as allowed Auth redirects. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before inviting people outside the Supabase project team. Deploy send-invitation with JWT verification enabled. Configure the function redirect for the deployed app. No mail credentials belong in client variables. Keep test data fictional.

The browser check `node scripts/check-workspace.cjs` requires Chrome and playwright-core. It checks the public form, mixed layout preview and Hindi at two viewport widths without sending mail.

**[Open the competition demo](https://sakshikp1401-lab.github.io/SocietyShield/demo/)** · [Offline HTML](https://github.com/sakshikp1401-lab/SocietyShield/releases/download/v0.5.0/SocietyShield-demo.html) · [Judge walkthrough](docs/SUBMISSION.md) · [Codex evidence](docs/EVIDENCE/README.md)

## Milestone 5 · Competition release

Start with a missing bank guarantee and follow it through the member question, minutes, progress report and meeting register. Use the slider to explore attendance scenarios without changing the recorded decisions. The public and offline builds use fictional data only. Sign-in and edits are available in the separate full application described below.

### Reproduce the judge release

Use Node 24. Run `npm ci`, `npm test`, `npm run build` and `npm run demo`. Open `release/index.html` directly. The release build uses a separate entry point, disables environment-file loading and embeds the application and styles in one HTML file. Do not publish the workspace or its environment files.

For the optional browser smoke test, use Chrome and make playwright-core available to Node, then run `node scripts/check-demo.cjs`. Pass the deployed URL as the first argument to repeat against Pages. Set CAPTURE_DEMO=1 to capture fictional screenshots during the local check. GitHub Actions rebuilds and deploys the demo from main after verification.

## Milestone 4 · Dashboard and member access

As the administrator, select a flat, open Add member, enter the invited email and name, choose the role and save. The app requests an email automatically. New users follow the email link and save their password to enter the assigned society. Existing password users keep their password. The invitation lasts seven days. Email links may expire sooner. Resend after a minute or use Copy invitation. If several invitations are pending and no specific link identifies one, choose the society in the inbox.

Open the sample society for fictional data. The Marathi switch covers dashboard and redevelopment navigation, timeline labels, key comparison and meeting labels, notices, sharing and progress headings. Some explanations and staff forms remain English. User text and original evidence are preserved.

- Review delayed stages, missing files, unspecified guarantees, visible unanswered questions and overdue commitments without verification. Counts reflect the viewer's access. Refresh for changes.
- Admins and committee can publish basic notices, record promises and contracts, and add dated progress entries. Contracts and entries marked Verified require a member-readable document version. Staff are responsible for checking independent evidence. The app does not authenticate the contents.
- Share prepares a date and stage counts for copying or WhatsApp. Staff can publish a seven-day read-only snapshot and revoke its link. Anyone with the link can see those counts. Copied text cannot be withdrawn. No names, register rows, files or free-form notes are shared.

### Hosting checklist

Use Node 24 with the committed lockfile. The Vercel configuration builds dist and sets privacy headers. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the hosting environment. Never upload local credentials. Confirm migrations in the target project and configure the exact HTTPS origin as the Supabase Auth site URL and allowed redirect. Verify sign-in, member acceptance and link revocation in separate browser profiles before distributing links. Localhost links only work locally. Use fictional data for the competition.

## Milestone 3 · Member participation

In the fictional preview, compare the three offers. Cedar Habitat has an explicitly zero shifting allowance and an unspecified guarantee. Open the linked source version, then find the unanswered guarantee question. Meeting & consent shows 53 recorded approvals and 47 written letters. Preview data is read-only.

For the signed-in pilot use fictional records only.

1. Staff add a member-visible proposal PDF in Document vault. In Compare offers publish the terms from that version. Use one column per proposal, including any later revisions. Leave missing terms blank. Staff enter amounts in rupees and additional area in square feet. The comparison does not score offers.
2. Members ask questions privately. Admins and committee can assign a staff reviewer and answer. Publishing shares the full text of both question and answer without account IDs. Review the text for personal information before sharing. Private replies are visible to the author and staff. Use Refresh to retrieve changes.
3. For the preliminary redevelopment decision only, record one meeting per date with a fixed total membership. Staff enter one consistent register code per member, including absentees. Codes are manual identifiers independent of app accounts. Edit an entry to correct the record. Reconcile codes with the original register to avoid duplicate people. Avoid concurrent edits to the same entry.
4. Staff verify eligibility for video attendance outside the app. Absent members have no decision. Record decisions already taken at the meeting. After the decision, use a separate restricted PDF for each approving member's written consent. Edit the entry to link it. Each version can be linked once per meeting. Members see aggregate counts only. Small groups can still reveal information through inference.

The preliminary count checks follow [pages 3–4 of the 30 September 2026 Maharashtra order](https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf#page=3). Quorum rounds two thirds of total membership up to a whole member. Physical attendance and approvals each round 51% of that total up. Missing entries remain incomplete when a threshold has not been reached. This records proceedings and supports review. It does not hold votes or establish legal validity.

The participation migration creates four private tables. Two scoped database functions enforce membership, staff actions and disclosure. Raw records are unavailable to authenticated clients through table grants. Changes append snapshots to the existing admin audit log. The member activity feed remains limited to visible document and stage events.
Redevelopment transparency for Maharashtra cooperative housing societies. Milestone 2 adds one timeline per society, versioned evidence and member activity. Only the unsigned sample is fictional and read-only.

## Run the preview
Use Node 24 and npm 11. From the repository root run

```sh
npm ci
npm test
npm run build
npm run dev
```

Open http://localhost:3000 and choose Explore a sample society. No credentials are needed. Sample counts are illustrative. No legal decisions are calculated.

## Connect a fresh Supabase project
For a local instance start Docker and run `npx supabase start` from the repository root. Use the API URL and publishable key reported locally. For hosted development use an empty test project and apply all SQL files in supabase/migrations once in ascending filename order through the SQL editor, or use `npx supabase login`, `npx supabase link --project-ref YOUR_REF` and `npx supabase db push` instead. Allow the exact development origin in Auth redirect settings. Enable email signups and require confirmation. Configure custom SMTP in Supabase Auth with a verified sender for residents. Keep SMTP keys only in the provider and Supabase dashboard.

Copy .env.example to .env.local and fill VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY with the project URL and public browser key. Restart Vite. Never use service credentials. Verify your email once after creating an account. Supabase restores sessions on the same browser. Sign out on shared devices. Existing users can choose Set password while signed in or request a password link (local mail is available through the mail viewer printed at startup).

Create a fictional workspace and add a building and flat. Follow the Add member instructions above. Sign in with the invited address in a separate browser profile. Check that the member cannot see admin forms. Use only test accounts. Membership removal and society verification are pending.

## Implementation
React uses Supabase Auth and database RLS. The creation function creates the society and admin together. Composite keys bind flats to buildings within one society. Members can read unit labels and their own membership. Admins can read the roster and insert history. Application roles cannot modify recorded history. Database owners remain trusted.

See [design](MVP-design.md) and [evidence](docs/EVIDENCE/README.md). Tests use PGlite with simulated Auth identities and jsdom. Hosted email delivery and service integration require separate smoke tests.

## Redevelopment workspace
Choose Explore a sample society. In Timeline, the delayed tender review cites v1. Open Document vault and expand Version history to compare v1 with v2. Sample downloads are text illustrations. Activity log combines the same dated records.

In a signed-in test workspace, admins and committee members can add a PDF in Document vault. Choose the audience carefully. Committee-only is the default. New versions inherit the audience, category and title. Publish a member-visible version, then use Update in Timeline to attach that exact revision. Enter the expected date, a summary and any reason for delay. Members can read shared updates and download visible versions. Use Refresh to fetch changes made in another session.

Eight stages summarise the developer route with page links to the [30 September 2026 order](https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf). Dates are society inputs. Overdue uses the Indian calendar date. These are tracking aids only.

PDF bytes (up to 5 MiB) live in a private PostgreSQL table so document metadata, content and audit entries commit together. RPCs check membership. RLS filters metadata. The member log combines append-only stage and version records without exposing raw audit actors. Corrections are new entries. Database administrators remain trusted. The client and database check file size and PDF prefix only. Use trusted fictional PDFs. Malware scanning, retention controls and larger object storage are pending.

## Install SocietyShield

Choose **Get the app** on Home. The installable web app opens the live workspace in a standalone window. On iPhone or iPad, use Safari's Share menu and Add to Home Screen. On compatible desktop and Android browsers use the install prompt or the browser menu.

[Android APK v1.4](https://github.com/sakshikp1401-lab/SocietyShield/releases/download/android-v1.4/SocietyShield.apk) requires Android 8+, current Android System WebView and internet access. Install over v1.0 and sign in once inside the app. Email links may open in your browser. Complete password setup there and return to the app to sign in. Long-press the icon for Announcements and Documents. Supply authored translations on devices without local translation support.

Android builds use PowerShell 7, Android Studio JBR, Gradle 9.3.1 (cached distribution) and SDK 36. Fetch the approved Android client configuration into android/out/google-services.json using firebase apps:sdkconfig ANDROID 1:892303692752:android:606c6f195a2b96b3915fd5 --project societyshield-webapp --out android/out/google-services.json. Run android/build.ps1 with the original signing credentials on this Windows account. The CreateSigningKey switch is for a first build only. Keep the original signing key and password backed up securely outside the repository. Windows protects the local password file with DPAPI. Increment the version code and update the download URL for a new release.

## Notifications, rental agreements and chat
Open the bell and select Enable on this device. Grant permission separately on each supported browser or Android installation. Category choices apply to new alerts for the selected society across devices. Chat and announcement alerts include the society, sender and a short preview. Android requests private lock-screen display. Android 1.4 uses Firebase Cloud Messaging with a periodic 15-minute fallback. Install the update and open it once while online. With notifications enabled, the device registers automatically when Google Play services are available. Battery restrictions, force-stop and network conditions can delay them. To remove a device, turn off alerts on it before uninstalling.

Assign the tenant and owner to the same flat. Mark the owner's flat rented. In My profile or the admin Members page, find Rental agreements, record the joining and start dates, enter the term in months, check the expiry and save. End the schedule when the tenancy ends. For an informal headcount, choose Community chat and Attendance poll. A Yes vote includes the voter and their guests. Each resident should count their party only once.

Deploy deliver-alerts with gateway JWT verification disabled and the independent database dispatcher check in place. Keep SS_VAPID_PRIVATE in server secrets. SS_VAPID_PUBLIC must match src/pushKey.ts. Build Android with the public Supabase client key in .env.local. Never bundle a service key.

## Parking and vehicles

Open Parking & vehicles → Spaces as a society admin. Add a labelled space, choose Resident or Visitor, then assign resident spaces to flats. Use Vehicles to register a two-wheeler or four-wheeler from your assigned flat. Select Park vehicle on arrival and Mark space empty on departure. An empty reserved space remains assigned until an admin releases it.

Admins and committee members use Visitor parking to pick the host flat and an empty visitor space, check in a visitor and record departure. To report a problem, choose Report issue, the space and a reason. Check Parking under the notification bell if you already customised categories. A Super Admin can switch the module off or on per society.

## Society operations

- Visitors & gate — Staff select a destination flat and enter a name and reason. The resident approves or denies the visit. Staff check approved guests in and out. Requests expire after 30 minutes. Use Refresh to update immediately.
- Maintenance bills — Admins enter a period, charge details, amount in rupees and due date for a flat. Record payment with a receipt reference only after collecting the full amount offline. Assigned owners see their balance.
- Meetings & events — Staff schedule the event in Indian Standard Time. Residents can change their Yes, Maybe or No response before the start.
- Power outages — Admins and committee members post the affected area, start and expected restoration in Indian Standard Time. Mark restored after verification. These updates are manual.

Super Admin controls each module separately. For accounts with saved notification settings, select Visitors, Bills, Community event and MSEB electricity under the bell as needed.

## Society accounts

Open Society accounts and select a month or the financial year containing that month. Download CSV exports the category summary. Print report and Print receipt use your browser print dialog, which may offer Save as PDF.

In monthly mode admins can add income or expenses with a unique reference and set a monthly spending budget per category. Enter other income only. Record full maintenance payments under Maintenance bills. They count automatically on the date payment was recorded. To correct a manual transaction, open Ledger, void the transaction with a reason, then enter the replacement.

Admins and current assigned owners can open Receipts for paid maintenance in the chosen period when billing is enabled. Other residents see aggregate totals. Super Admin can disable Society accounts independently for each society.

## Maintenance payment reminders

Assigned owners can enable Bills under the bell. Unpaid bills trigger reminders at 10 a.m. IST three days before the due date, on the due date and every seven days overdue. Payment collection is disabled until a verified merchant is connected. Continue to record offline payments in Maintenance bills. Find paid receipts in Society accounts.

## Guard onboarding and visitor passes

1. In Visitors & gate → Security guards, the admin enters a guard name and dedicated email address. Create an activation code and share it privately with that guard within 24 hours. This step does not send email.
2. The guard signs up with that address, verifies it, sets a password and signs in. Choose Activate guard account before registering or joining any society. Paste the code. Future sign-ins open the gate desk. Admins can revoke access under Security guards.
3. Residents can create a single-use QR in Visitor pass. Share it only with the intended guest. At the gate, use Verify visitor pass to read a QR photo or enter the full pass code. Check the name and destination before admitting. Record departure in the visitor list.
4. Log deliveries under Parcels and ask the household to confirm collection. Refresh desk to see the latest parcels and notices. Enable Visitors under the notification bell. Emergency alerts are supplemental only.

## Amenities

Admins add a clubhouse, gym, terrace, community hall or custom facility with capacity and opening hours. Choose a date up to 90 days ahead and check Reserved times. Book in India time. A booking reserves the whole space. Use My bookings to cancel before the start. Refresh for the latest availability.

## Domestic staff and SOS

In Domestic staff, request access for a household worker. Admins can assign a worker directly to a flat or approve requests. Guards and admins use Check in and Check out. Open Attendance to review visits.

In SOS & safety, choose the emergency type, enter your location and confirm Send SOS. The society response team can acknowledge and close the incident. Acknowledgement does not mean responders have arrived. The private emergency contact is a manual dial link. SOS does not contact emergency services. In India use the separate Call 112 link for emergency help. See the [Ministry of Home Affairs emergency response system](https://www.mha.gov.in/index.php/scheme/dial-112-emergency-response-support-system-erss).

Check Staff and Safety under the bell if you saved notification preferences before this update. Do not rely on app delivery in emergencies.
