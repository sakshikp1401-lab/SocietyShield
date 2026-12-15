# SocietyShield
Redevelopment transparency for Maharashtra cooperative housing societies. Milestone 1 provides account and workspace setup. The redevelopment view is fictional and read-only.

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
For a local instance start Docker and run `npx supabase start` from the repository root. Use the API URL and publishable key reported locally. For hosted development use an empty test project and apply supabase/migrations/20261215000100_foundation.sql once through the SQL editor, or use `npx supabase login`, `npx supabase link --project-ref YOUR_REF` and `npx supabase db push` instead. Allow the exact development origin in Auth redirect settings. Enable email magic links and signups.

Copy .env.example to .env.local and fill VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY with the project URL and public browser key. Restart Vite. Never use service credentials. Open the sign-in link on the same device (local mail is available through the mail viewer printed at startup).

Create a fictional workspace. Add a building and flat. In a second browser sign in with another email, expand My account ID and share the ID privately with the administrator. The admin grants member or committee access. Refresh the second browser. Check that the second account cannot see admin forms. Use only test accounts. Invitations, removal, society verification, flat assignments and different committee workflows are pending.

## Implementation
React uses Supabase Auth and database RLS. The creation function creates the society and admin together. Composite keys bind flats to buildings within one society. Members can read unit labels and their own membership. Admins can read the roster and insert history. Application roles cannot modify recorded history. Database owners remain trusted.

See [design](MVP-design.md) and [evidence](docs/EVIDENCE/README.md). Tests use PGlite with simulated Auth identities and jsdom. Hosted email delivery and service integration require separate smoke tests.
