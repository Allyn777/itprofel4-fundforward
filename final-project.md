# FundFlow — Simplified Full-Stack Loan Management System

> **Final Project Implementation Guide / OpenCode Build Specification**  
> **Difficulty target:** Beginner–Intermediate (about 5–6/10)  
> **Purpose:** Educational demonstration, not a licensed lending platform or real-money payment processor.

## 1. Project Summary

Build a fully functioning responsive loan management website called **FundFlow** using **Next.js (App Router), TypeScript, Tailwind CSS, Supabase Auth, Supabase PostgreSQL, and Supabase Storage**. There is **NO Docker**. Use Next.js server-side code (Server Actions or Route Handlers) for privileged operations and business logic, while Supabase provides authentication, database, and file storage.

Only **two roles** are needed:

- **Borrower:** Registers, completes profile, uploads identity documents and a 1×1 profile photo, requests manual identity review, applies for a loan *only after verification*, tracks application status, sees repayment schedule, and views recorded payments.
- **Admin:** Reviews borrower verification submissions, approves/rejects identity verification, reviews/approves/rejects loans, records repayments manually, manages borrower accounts, and views basic summary statistics.

**IMPORTANT:** This is a real full-stack project, not static UI. All core actions must persist in Supabase, be protected by authorization, and use server-validated data. Keep the architecture and design simple enough to explain during a college final-project defense.

## 2. Fixed Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js App Router + TypeScript |
| Design | Tailwind CSS + accessible, responsive components |
| Backend / business rules | Next.js Server Actions and/or Route Handlers |
| Database | Supabase PostgreSQL |
| User accounts | Supabase Auth (email/password) |
| Documents / 1×1 photo | Supabase Storage (private buckets) |
| Authorization | Supabase Row Level Security (RLS) + server-side checks |
| Validation | Zod or equivalent server-side schemas |
| Charts | Optional simple dashboard cards; no chart dependency required |

**Do not add:** Docker, Prisma, Stripe, payment gateway integration, facial recognition, OCR, AI scoring, third-party KYC, staff role, or complicated analytics.

## 3. Authentication Policy (Project Only)

- Use Supabase email/password sign-up and login.
- **Do NOT require email confirmation** for this classroom project. In Supabase Dashboard: **Authentication → Providers → Email → disable “Confirm email”** (exact dashboard labels may vary).
- This is a classroom simplification: an unverified email is **not proof of ownership**. Do not claim the user is email-verified or that manual document review is real identity verification.
- Require a reasonable password length, prevent duplicate registration, and show generic errors when appropriate.
- A newly registered user must always be assigned the **borrower** role by secure server/database logic. Never allow users to choose `admin` during registration or change their own role.
- Before the initial schema migration, the project owner creates exactly one user in Supabase Auth. The migration verifies that exactly one Auth user exists and assigns that account the `admin` profile role. Every user created after setup is always a borrower; there is no public admin registration or client-controlled role selection.
- Protect all admin pages and admin actions on the server, not just in the sidebar UI.
- **Never expose the Supabase service-role/secret key to browser code or `NEXT_PUBLIC_` variables.** Avoid service-role credentials unless a server-only task genuinely requires them.

## 4. Borrower Registration and Manual Verification

### 4.1 Sign up

Borrower enters:

- Full name
- Email address
- Password
- Phone number

When the account is created, save an associated profile with `role = borrower` and `verification_status = unsubmitted`. The borrower may sign in immediately because email confirmation is disabled.

### 4.2 Complete identity profile

The borrower must fill in:

- Full name
- Contact number
- Complete address
- Date of birth (adult-only for demo, if the project chooses to enforce it)
- Occupation (optional)

Required document uploads are separate fields, **one file for each**:

1. **Valid ID — front image**
2. **Valid ID — back image**
3. **1×1 profile photo / selfie**

The UI must show upload previews, replace/remove before submission, clear file-type/size limits, and a submission status indicator. Accept **JPEG and PNG** only, with a practical maximum such as **5 MB per image**. Verify file type and size on the server/storage policies, not only by extension or client validation. Do not try to automate ID recognition or image similarity checks.

Prefer **fictional data and mock/sample ID images** for project testing and defense. Never use actual identity documents without informed permission. Restrict access and define a deletion process for test uploads.

### 4.3 Verification statuses

| Status | Borrower sees | Admin action |
|---|---|---|
| `unsubmitted` | Complete your profile and upload 3 images | Nothing to review |
| `pending` | Verification under review; loan application locked | View details, approve or reject |
| `verified` | Verified; Apply for Loan unlocked | May review approval history |
| `rejected` | Rejection reason + Resubmit button | Review a later resubmission |

Rules:

- Borrowers may create or update verification information while `unsubmitted` or `rejected`.
- Pressing **Submit for Verification** checks required information and all three uploads, then changes status to `pending`.
- Borrowers must **not** be able to set `verified`, `pending` (without a valid submission), or `rejected` directly through their own database updates.
- While status is `pending`, verification images and submitted identity details should be read-only until admin decides (for a simple first version).
- Only an admin can set `verified` or `rejected`, and rejected submissions require an explanation.
- Store which admin reviewed the request and the decision timestamp.
- Only `verified` borrowers may create new loan applications. This must be enforced in the database/secure server operation, **not only the UI**.
- If verification is revoked or downgraded later, block *new* applications; do not delete existing loan/payment history.

## 5. Loan Management

### 5.1 Borrower applies for a loan

After verification, borrower enters:

- Amount (PHP)
- Purpose (simple text)
- Loan term (choose **3, 6, or 12 months**)

Use a fixed **simple flat interest rate of 10% for the entire loan term** for the classroom demo (NOT per month or per year). Display the formula prominently:

- `interest = principal × 0.10`
- `total_payable = principal + interest`
- `monthly_due = total_payable / term_in_months`

For example, ₱6,000 for 6 months → ₱600 total flat interest → ₱6,600 payable → ₱1,100/month. Use proper decimal arithmetic and round to centavos. Adjust the last installment for any rounding difference so the total exactly matches `total_payable`.

Clearly label this as an **illustrative project formula** rather than a real-world lending recommendation. Cap amounts in a configurable demo range (e.g., ₱1,000–₱50,000); validate amount and term on the server.

### 5.2 Loan statuses and approval

Statuses: `pending`, `approved`, `rejected`, `paid`.

- New application starts `pending`.
- Admin sees borrower, amount, purpose, term, calculated totals, verification status, and application date.
- Admin may approve or reject **pending** applications only.
- Rejection requires a reason and is displayed to the borrower.
- On approval, atomically set approval data and generate all scheduled monthly installments (due dates begin one calendar month after approval; use consistent date-only arithmetic).
- Do not generate duplicate schedules if an approval action is retried.
- Borrowers can see only their own loan records.
- Only admin can change approval status; borrower cannot edit financial terms after submission.

### 5.3 Manual repayment recording (No online payments)

- Borrower sees payment schedule, total payable, total paid, and outstanding balance.
- **Admin records a payment manually** when a hypothetical cash/over-the-counter payment is received.
- Admin selects an approved loan, enters payment amount, payment date, and optional note/reference.
- Store each payment as its own immutable financial record; do not directly overwrite `amount_paid` without recording its source.
- Reject negative/zero payments and payments exceeding the outstanding balance.
- Update the displayed balance from payment records; apply payments to oldest unpaid installments first.
- Use a transaction/secure database function so simultaneous payments cannot overpay or corrupt balances.
- When outstanding balance reaches zero, set loan status to `paid`.
- Do not offer real-money collection, QR payments, PayPal, GCash, or Stripe.

## 6. Screens and Navigation

### Public

- `/` — landing page with a short explanation and login/register links
- `/login` — email/password login
- `/register` — borrower-only registration

### Borrower (authentication required)

- `/borrower/dashboard` — welcome header, verification status, active loan summary, balance
- `/borrower/verification` — personal details, ID front/back, 1×1 image upload, submit/re-submit
- `/borrower/loans` — own applications with status badges
- `/borrower/loans/new` — new loan application; blocked unless verified
- `/borrower/loans/[id]` — loan details, installment schedule, payments, rejection reason
- `/borrower/profile` — view/update allowed profile fields

### Admin (admin access only)

- `/admin/dashboard` — cards for borrowers, pending verification, pending loans, approved loans, outstanding total
- `/admin/verifications` — list/filter pending/verified/rejected borrower submissions
- `/admin/verifications/[id]` — borrower details + private previews of ID front, ID back, 1×1 photo; approve/reject with reason
- `/admin/loans` — applications list with status filters
- `/admin/loans/[id]` — review/approve/reject + payments table + record payment action
- `/admin/borrowers` — basic borrower listing and verification status

UI guidance: use a clean sidebar/top navigation, white cards, simple blue/gray accents, clearly labeled forms, loading states, empty states, validation errors, and mobile-responsive tables. Avoid oversized animations and unnecessary complexity.

## 7. Database Design (Supabase PostgreSQL)

Implement SQL migrations or a `supabase/schema.sql` script with constraints and RLS. Use UUID identifiers and `timestamptz` for audit times. Store money in **`numeric(12,2)`**, not JavaScript floats as the canonical source.

### Table: `profiles`

- `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
- `full_name text NOT NULL`
- `phone text`
- `address text`
- `date_of_birth date`
- `occupation text`
- `role text NOT NULL DEFAULT 'borrower' CHECK (role IN ('admin','borrower'))`
- `verification_status text NOT NULL DEFAULT 'unsubmitted' CHECK (...)`
- `verification_rejection_reason text`
- `verified_by uuid REFERENCES profiles(id)` (nullable)
- `verified_at timestamptz` (nullable)
- `created_at timestamptz DEFAULT now()`
- `updated_at timestamptz DEFAULT now()`

### Table: `verification_documents`

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrower_id uuid NOT NULL REFERENCES profiles(id)`
- `document_type text NOT NULL CHECK (document_type IN ('id_front','id_back','profile_photo'))`
- `storage_path text NOT NULL` (private bucket object path, **not a public URL**)
- `uploaded_at timestamptz DEFAULT now()`
- Unique constraint on `(borrower_id, document_type)` for the current three documents

### Table: `loans`

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `borrower_id uuid NOT NULL REFERENCES profiles(id)`
- `principal numeric(12,2) NOT NULL CHECK (principal > 0)`
- `purpose text NOT NULL`
- `term_months integer NOT NULL CHECK (term_months IN (3,6,12))`
- `interest_rate numeric(5,4) NOT NULL DEFAULT 0.10`
- `interest_amount numeric(12,2) NOT NULL`
- `total_payable numeric(12,2) NOT NULL`
- `status text NOT NULL DEFAULT 'pending' CHECK (...)`
- `rejection_reason text`
- `approved_by uuid REFERENCES profiles(id)`
- `approved_at timestamptz`
- `created_at timestamptz DEFAULT now()`

### Table: `installments`

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `loan_id uuid NOT NULL REFERENCES loans(id)`
- `installment_number integer NOT NULL`
- `due_date date NOT NULL`
- `amount_due numeric(12,2) NOT NULL CHECK (amount_due > 0)`
- `created_at timestamptz DEFAULT now()`
- Unique `(loan_id, installment_number)`

### Table: `payments`

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `loan_id uuid NOT NULL REFERENCES loans(id)`
- `amount numeric(12,2) NOT NULL CHECK (amount > 0)`
- `payment_date date NOT NULL`
- `reference_note text`
- `recorded_by uuid NOT NULL REFERENCES profiles(id)`
- `created_at timestamptz DEFAULT now()`

For allocation to installments, either add a small `payment_allocations` table (`payment_id`, `installment_id`, `amount`) **or** calculate installment paid totals in a safe, deterministic server-side allocation view. Prefer a `payment_allocations` table for auditable installment balances if feasible.

### Relationships

- Auth user **1→1** profile
- Profile **1→many** loans
- Profile **1→many** verification documents (up to 3 current document types)
- Loan **1→many** installments
- Loan **1→many** payments

### Required database safeguards

- Auto-create borrower profile on sign-up with a secure trigger or trusted server process.
- Use a secure admin-check function or equivalent authorization scheme; prevent a borrower from escalating their own role.
- Enforce `verified` status before a loan insert; do not rely on browser state.
- Calculate principal, interest, and total payable in trusted server/database code, ignoring submitted derived totals.
- Put approval and payment financial transitions inside database transactions (e.g., carefully written Postgres RPC functions) where necessary.
- Maintain sensible indexes on `borrower_id`, `loan_id`, `status`, and creation dates.

## 8. Supabase Storage and Security

Create a **private** Storage bucket named `borrower-verification`.

Storage paths follow:

```text
{borrower_uuid}/id_front/{random_filename}.jpg
{borrower_uuid}/id_back/{random_filename}.jpg
{borrower_uuid}/profile_photo/{random_filename}.jpg
```

The stored path is saved in `verification_documents`. Never put government ID documents into the Next.js `public/` folder, a public Storage bucket, or a publicly accessible CDN URL.

Required rules:

1. Authenticated borrowers can upload/read their **own** document objects only, and only while their verification status allows changes.
2. Admins can read document objects for review, but cannot casually modify borrowers' uploaded IDs.
3. Previews use private, time-limited signed URLs from an authorized context, or authenticated object downloads; do not persist signed URLs in the database.
4. Enforce MIME/size restrictions and unpredictable filenames; guard against unauthorized path substitution.
5. Clean up replaced/abandoned files safely, without leaving private documents indefinitely.
6. RLS must be enabled on every application table, with policies for the correct read/write cases. Do **not** create general `authenticated` read access to other borrowers' information.

**Privacy note:** Avoid storing genuine IDs for demos. Use fictitious example uploads and explain in the defense that this is manual *review*, not a high-assurance identity-proofing system.

## 9. Security/Authorization Matrix

| Action | Borrower | Admin |
|---|---|---|
| Register account | Yes | No public admin signup |
| Read/edit own permitted profile details | Yes | Read borrower records |
| Upload own required verification images | Yes, when allowed | Review only |
| Change identity verification status | No | Yes |
| Submit loan application | Only if verified | No borrower applications on behalf of users in MVP |
| View loan applications | Own only | All |
| Approve/reject loan | No | Yes |
| Record repayment | No | Yes |
| View payment history | Own only | All |
| Change role | No | Provisioned securely by developer only |

Authorization must be tested both by using the UI **and by attempting unauthorized direct API/database calls**.

## 10. Typical End-to-End Demo

1. Developer creates exactly one test user in Supabase Auth before applying the schema; the migration assigns that sole existing account as admin.
2. Borrower registers (no email confirmation) and logs in.
3. Borrower tries to apply for loan; app explains verification is required and blocks submission server-side.
4. Borrower completes personal details and uploads ID front, ID back, and 1×1 photo **as three distinct images**.
5. Borrower submits verification; sees `Pending`.
6. Admin logs in; opens borrower review and displays all three private uploads.
7. Admin verifies the borrower or rejects with reason. If rejected, borrower corrects details and resubmits.
8. Verified borrower applies for ₱6,000 over 6 months; system shows flat 10% interest, total ₱6,600, six ₱1,100 installments.
9. Admin approves the application; a six-month schedule appears, without duplication.
10. Admin records a sample ₱1,100 cash payment; borrower sees their outstanding balance drop to ₱5,500.
11. Admin records five additional sample payments; loan becomes `Paid` at ₱0 outstanding.
12. Demonstrate that a second borrower cannot access the first borrower's data and cannot access `/admin`.

## 11. Project Structure (Suggested)

```text
fundflow/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (auth)/register/page.tsx
│   ├── admin/dashboard/page.tsx
│   ├── admin/verifications/page.tsx
│   ├── admin/verifications/[id]/page.tsx
│   ├── admin/loans/page.tsx
│   ├── admin/loans/[id]/page.tsx
│   ├── admin/borrowers/page.tsx
│   ├── borrower/dashboard/page.tsx
│   ├── borrower/verification/page.tsx
│   ├── borrower/loans/page.tsx
│   ├── borrower/loans/new/page.tsx
│   ├── borrower/loans/[id]/page.tsx
│   ├── borrower/profile/page.tsx
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/
│   ├── layout/
│   ├── verification/
│   └── loans/
├── lib/
│   ├── supabase/client.ts
│   ├── supabase/server.ts
│   ├── auth.ts
│   ├── validation.ts
│   └── loan-calculations.ts
├── supabase/
│   ├── schema.sql
│   ├── policies.sql
│   └── seed-demo.md
├── .env.example
├── README.md
└── package.json
```

Use the current recommended Supabase SSR pattern compatible with the installed Next.js version. Actual folders may vary; prefer clean, maintainable code rather than copying this tree blindly.

## 12. Environment Setup

The developer will create their own Supabase project, then add:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
```

If the current Supabase SDK recommends a `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, choose one consistent variable name and document it clearly. Do not commit actual keys or store the service-role key in frontend files. Add `.env.local` to `.gitignore` and provide `.env.example` with placeholders only.

Write README steps for installing Node.js dependencies, creating tables/policies, setting up the private bucket, turning off email confirmation, securely provisioning a test admin, running `npm run dev`, and running checks.

## 13. Implementation Stages for OpenCode

Implement in these **7 stages**, verifying each one before the next:

### Stage 1 — Initial Project and UI Shell

- Create Next.js TypeScript + Tailwind project.
- Build clean responsive navigation, public home, login/register pages, admin and borrower layouts.
- Set up environment placeholders and Supabase client utilities.

### Stage 2 — Database, RLS, and Authentication

- Create schema, constraints, and core security policies.
- Implement borrower registration/login/logout and automatic borrower profiles.
- Add secure role redirects and protected routes.
- Explain how the sole existing Supabase Auth user is assigned as the initial admin during migration.

### Stage 3 — Borrower Verification

- Build borrower profile + three-image uploads (front ID, back ID, 1×1 photo).
- Create private Storage bucket policies and verification records.
- Build admin review, approve/reject, resubmission, and status UI.
- Confirm a borrower cannot approve themselves or access others' files.

### Stage 4 — Loan Applications

- Implement verified-only application form, simple interest calculation, validation, status tracking, and admin loan lists.
- Block unverified applications in trusted backend/database code.

### Stage 5 — Approvals and Repayment Schedule

- Implement admin approval/rejection with rejection reasons.
- Generate accurate installment dates and money amounts exactly once.
- Protect financial terms from borrower changes.

### Stage 6 — Manual Payments and Dashboards

- Implement transaction-safe manual payment recording by admin.
- Show installment statuses, borrower payment history, outstanding balances, and `paid` status.
- Admin dashboard displays real totals; borrower dashboard displays only the user's own data.

### Stage 7 — Testing, Polish, and Defense Readiness

- Test role protections, ID privacy, duplicate submissions, money edge cases, and mobile layout.
- Fix all TypeScript/build/lint errors; run relevant tests.
- Write README and provide sample/demo test accounts setup (no committed passwords).
- Provide an ERD, short system description, features list, and defense demo script.

## 14. Acceptance Checklist

- [ ] Supabase email/password signup/login works with email confirmation disabled.
- [ ] Public users can only register as borrowers.
- [ ] Borrowers can upload ID front, ID back, and 1×1 photo separately.
- [ ] Images and private document paths are protected from other borrowers.
- [ ] Pending and rejected borrowers cannot successfully create loans even via direct backend calls.
- [ ] Admin can review, approve, or reject verifications and give rejection reasons.
- [ ] Verified borrowers can submit loans, see own status, and see their own payment history.
- [ ] Simple interest and installment schedules calculate correctly to the centavo.
- [ ] Admin can approve/reject loans and record manual payments.
- [ ] Duplicate approvals and simultaneous payments do not cause duplicate schedules/overpayments.
- [ ] Loan changes to `paid` when and only when balance reaches zero.
- [ ] Dashboard numbers come from actual Supabase data, not hardcoded examples.
- [ ] Protected admin routes and backend operations reject borrowers.
- [ ] Clean, responsive UI; loading/empty/error states; successful production build.
- [ ] README, `.env.example`, SQL schema/policies, ERD, and defense steps included.

## 15. Ready-to-Paste OpenCode Prompt

```text
Read `final-project.md` completely, then implement FundFlow as a real working full-stack college final project.

Use ONLY Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, Supabase PostgreSQL, and private Supabase Storage. NO Docker, NO Stripe, NO Prisma, NO staff role, NO OCR or facial recognition.

Follow all 7 stages in order. Use two roles: Admin and Borrower. Disable email confirmation in the Supabase setup instructions (I will toggle it in my dashboard). Borrowers must upload three separate images (valid ID front, valid ID back, 1x1 profile photo) and submit for manual admin verification. Unverified borrowers MUST be unable to apply for a loan, including at the database/backend level. Only admin can verify borrowers, approve/reject loans, and record payments.

Implement an illustrative flat 10% total interest rate, 3/6/12-month terms, real installment schedules, and manual repayments (no actual online payment gateway). Use secure RLS, private Storage, server-side authorization and validation, and transaction-safe loan/payment operations. Avoid mock-only UI: all main screens must work with Supabase.

At each stage run the relevant checks, explain any Supabase dashboard actions or SQL I need to execute, and fix errors before proceeding. Include SQL migrations/policies, .env.example, README, ERD, and an end-to-end demo guide for our final project defense. Keep code and features beginner-friendly and maintainable.
```

---

**Final-project note:** The admin's inspection of a submitted image is **manual document review only**, not guaranteed legal identity verification. The project is intended for controlled classroom demo accounts and simulated loans/repayments.
