# FundFlow

FundFlow is a two-role loan management system for a classroom demonstration. Borrowers complete manual identity verification before applying. An administrator reviews verification requests, decides loan applications, and records simulated repayments. The system does not issue real funds or process online payments.

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- Supabase Auth, PostgreSQL, Row Level Security, and private Storage
- Zod server-side validation
- PostgreSQL RPC functions for transaction-safe business workflows

## Local setup

1. Install dependencies with `npm.cmd install` on Windows PowerShell or `npm install` elsewhere.
2. Create exactly one user in Supabase Authentication. This existing user becomes the initial admin.
3. Run the SQL files under `supabase/migrations/` in filename order using the Supabase SQL Editor.
4. Disable email confirmation for the classroom project in Supabase Authentication settings.
5. Add `http://localhost:3000` to the Supabase site URL and allowed redirect URLs.
6. Copy `.env.example` to `.env.local` and enter the project URL and publishable key.
7. Start the app with `npm.cmd run dev`.

The migration intentionally aborts unless exactly one Auth user exists. All accounts created after migration receive the `borrower` role from a database trigger. There is no staff role and no public admin registration.

## Core workflow

1. A borrower registers and receives an `unsubmitted` verification status.
2. The borrower completes identity details and uploads ID front, ID back, and a profile photo.
3. The admin approves or rejects the verification request.
4. Only a verified borrower can submit a loan application.
5. The admin approves or rejects a pending loan.
6. Approval atomically generates the complete installment schedule.
7. The admin records simulated payments, which are allocated to the oldest installment first.
8. The loan becomes `paid` when its outstanding balance reaches zero.

## Financial rule

FundFlow uses a fixed illustrative flat rate of 10% for the full term:

```text
interest = principal × 0.10
total payable = principal + interest
estimated monthly due = total payable ÷ term months
```

Allowed terms are 3, 6, or 12 months. Principal is limited to PHP 1,000–50,000. PostgreSQL stores authoritative money values as `numeric(12,2)`. Schedule generation uses integer centavos and assigns any rounding remainder to the final installment.

## Security model

- Every application table has Row Level Security enabled.
- Borrowers can read only their own financial and verification records.
- Identity fields and documents are locked while verification is pending or approved.
- Verification documents use borrower-owned UUID folders in a private bucket and short-lived signed preview URLs.
- Admin authorization is checked from the current `profiles` row inside database functions.
- Loan approval and payment posting lock records to prevent duplicate schedules and overpayment races.
- Payment requests carry a unique idempotency UUID.
- No service-role key is required. Authenticated borrowers can write only to their own private Storage folder while their verification status permits changes.

For this classroom deployment, file checks cover declared MIME type, a 5 MB limit, and JPEG/PNG signatures in the server action. Storage RLS prevents cross-user access, but this is not a substitute for a production malware-scanning or image-processing service.

## Entity relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  PROFILES ||--o{ VERIFICATION_DOCUMENTS : uploads
  PROFILES ||--o{ LOANS : requests
  LOANS ||--o{ INSTALLMENTS : schedules
  LOANS ||--o{ PAYMENTS : receives
  PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocates
  INSTALLMENTS ||--o{ PAYMENT_ALLOCATIONS : receives
```

## Verification

Run before handing over changes:

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd audit --omit=dev
```

See `SUPABASE_SETUP.md` for the hosted Supabase setup sequence.
