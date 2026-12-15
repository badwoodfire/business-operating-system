# Business OS

A free-tier-first business management workspace for small online sellers, with practical PKR workflows.

## Current application

- Dashboard, orders, inventory, customers, payments, expenses, reports and settings.
- React 18 + TypeScript + Vite.
- Local-first operation with JSON backup and restore.
- Optional Supabase email/password authentication and cloud workspace sync.
- Workspace data is tenant-scoped using PostgreSQL row-level security (RLS).
- No paid API, AI service or payment gateway is required.

## Cloud setup (free-tier services)

1. Create a free Supabase project at https://supabase.com/.
2. Open the project's SQL Editor and run `supabase/migrations/0001_cloud_workspaces.sql`.
3. In Supabase Project Settings → API, copy the Project URL and anon/publishable key. **Never use the service_role key in browser code or commit it to GitHub.**
4. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. In Supabase Authentication → URL Configuration, add `http://localhost:5173` and your deployed app URL to allowed redirect URLs.
6. Run `npm install` and `npm run dev`.
7. Open Account → Create an account. A private workspace is provisioned automatically by a database trigger. If email confirmation is enabled, confirm your email before signing in.
8. Sign in on another device with the same account to load the same cloud workspace.

The first account sign-in migrates the existing browser workspace when the cloud workspace is empty. Afterward, the cloud copy is authoritative at sign-in. Keep periodic JSON backups.

## Free hosting

Vercel's free Hobby plan can host the static Vite build:

1. Import this GitHub repository into https://vercel.com/.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel → Project Settings → Environment Variables.
4. Redeploy after adding variables.
5. Add the Vercel production URL to Supabase Authentication → URL Configuration.

A `vercel.json` rewrite is included for the app's hash-based routes. Free-tier quotas, data limits, inactivity policies and provider terms can change; hosting is not guaranteed to remain free forever.

## Data model and security

- Each new auth user receives a separate workspace and owner membership.
- The browser can read and write workspace snapshots only when the signed-in user is a member of that workspace.
- Row-level security is enabled on all workspace tables.
- The Supabase service-role key is not used by the client.
- Workspace snapshots preserve the existing application data structure and simplify migration from local storage.
- Account recovery uses Supabase's email password-reset flow.

## Important current limitations

This is the first cloud-enabled release, not yet a mature multi-tenant SaaS product:

- Cloud sync saves the workspace snapshot after edits and loads it on sign-in/refresh. Real-time simultaneous editing and conflict resolution are not implemented.
- The schema supports owner/admin/staff/viewer role labels, but employee invitations and server-enforced per-role permissions are not yet exposed in the UI.
- Payments are manual records; there is no bank, Easypaisa, JazzCash or card processor integration.
- Profit remains an estimate until product cost of goods sold, returns, taxes, shipping and fees are recorded.
- Multi-product order line items are supported, with stock deduction/restoration and order-linked outstanding payment records. Stock movement history, audit logs, automated recurring tasks and CSV/PDF reporting are still planned.
- Do not store card numbers, bank passwords, identity documents or other highly sensitive data in workspace notes.

## Run and verify

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

See `docs/DEPLOYMENT.md` for the step-by-step Supabase and Vercel checklist.
