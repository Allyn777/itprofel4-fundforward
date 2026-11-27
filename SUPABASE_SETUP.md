# Supabase setup

1. Create exactly one user in Supabase Authentication. This is the initial admin account.
2. Open the Supabase project SQL Editor.
3. Run `supabase/migrations/202611260001_initial_schema.sql` in full. The migration assigns the sole existing Auth user the `admin` profile role.
4. Run `supabase/migrations/202611260002_authenticated_verification_uploads.sql` in full. This enables borrower-owned private uploads without a service-role key.
5. In Authentication > Providers > Email, disable email confirmation for this classroom project.
6. In Authentication > URL Configuration, add `http://localhost:3000` as the site URL and allowed redirect URL.
7. Start the app with `npm.cmd run dev` and log in using the existing admin credentials.

The migration intentionally fails if the project does not contain exactly one Auth user. It creates profiles, verification documents, loans, installments, payments, allocations, RLS policies, and the private `borrower-verification` Storage bucket. Every account created after the migration is a borrower. There is no staff role or public admin registration.

No service-role key is required. Borrowers upload with their authenticated session, and private Storage policies restrict writes to their UUID folder while verification is editable. Loan, verification-decision, and payment authority comes from the current user's database role and transaction-safe RPC functions.
