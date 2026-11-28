# Supabase setup

1. Create exactly one user in Supabase Authentication. This is the initial admin account.
2. Open the Supabase project SQL Editor.
3. Run `supabase/migrations/202611260001_initial_schema.sql` in full. The migration assigns the sole existing Auth user the `admin` profile role.
4. Run `supabase/migrations/202611260002_authenticated_verification_uploads.sql` in full. This enables borrower-owned private uploads without a service-role key.
5. Run `supabase/migrations/202611270003_workflow_integrity.sql` and `supabase/migrations/202611280004_reopen_verification.sql`, in order. If your database is already set up, apply only migrations not yet run; don't rerun the initial schema.
6. In Authentication > Providers > Email, disable email confirmation for this classroom project. After registration, borrowers go to the login page and enter their own credentials.
7. In Authentication > URL Configuration, set the Site URL to your Vercel production URL when deployed, or `http://localhost:3000` for local setup.
8. Start the app with `npm.cmd run dev` and log in using the existing admin credentials.

The migration intentionally fails if the project does not contain exactly one Auth user. It creates profiles, verification documents, loans, installments, payments, allocations, RLS policies, and the private `borrower-verification` Storage bucket. Every account created after the migration is a borrower. There is no staff role or public admin registration.

No service-role key is required. Borrowers upload with their authenticated session, and private Storage policies restrict writes to their UUID folder while verification is editable. Loan, verification-decision, and payment authority comes from the current user's database role and transaction-safe RPC functions.

## Co-makers

Apply `202611280005_co_makers.sql` and then `202611280006_manual_co_makers.sql` before deploying the updated loan form. Skip any migration already applied. New loans above ₱10,000 require either a FundFlow co-maker who accepts in the portal or a hard-copy co-maker whose fully paid loan in good standing and signed consent are verified by an admin. For the hard-copy option, open the application in **Admin → Loan records** and complete the **Hard-copy co-maker** section before approving. Verified hard-copy history can be reused for a matching co-maker, but signed consent is recorded for each application.
