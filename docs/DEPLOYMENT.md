# Deploy Business OS with free-tier services

## A. Supabase database and authentication

1. Create a Supabase project and save the database password somewhere private.
2. In SQL Editor, paste and run `supabase/migrations/0001_cloud_workspaces.sql` from this repository.
3. In Authentication → Providers, enable Email. Decide whether email confirmation should be required; requiring it is safer for a public app.
4. In Authentication → URL Configuration, set the Site URL to your Vercel URL. Add `http://localhost:5173/**` and your production URL to the Redirect URLs list.
5. In Project Settings → API, copy the Project URL and anon/publishable key only.

## B. Local development

1. Copy `.env.example` to `.env.local`.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `npm install`, then `npm run dev`.
4. Create a test account and verify a workspace appears in `workspaces`, `workspace_members` and `workspace_data`.
5. Create sample records, refresh the page and confirm they remain. Sign in from a second browser to verify cloud loading.

## C. Vercel deployment

1. Import `badwoodfire/business-operating-system` into Vercel.
2. Use the Vite preset, `npm run build`, and `dist` as the output directory.
3. Add both Vite environment variables for Preview and Production environments.
4. Deploy and copy the resulting production URL.
5. Add that URL to Supabase Authentication → URL Configuration and redeploy if necessary.

## D. Final verification

- Sign up with a new email and complete email confirmation if enabled.
- Sign in and confirm the top bar shows Cloud synced after the initial load.
- Add a customer and an order; verify the workspace snapshot changes in Supabase.
- Open the same account on another device and verify it loads the same records.
- Sign out and verify the previous account's workspace is no longer displayed.
- Download a JSON backup and test restoring it in a non-production workspace.

## Security and operational notes

- Never add a Supabase `service_role` key to a `VITE_` variable, browser source, GitHub commit or Vercel client environment.
- The SQL migration uses RLS to isolate workspace rows by membership. Review the policies before introducing team invitations or privileged operations.
- Current cloud storage is a single JSON snapshot per workspace. It is suitable for this early release but does not provide row-level audit history or conflict-safe concurrent editing.
- Keep regular exports. Free provider tiers have limits and can change; monitor usage and review the provider's current terms.
- Before using this for a real business, add automated end-to-end tests, audit logs, a conflict-resolution strategy and a tested recovery procedure.
