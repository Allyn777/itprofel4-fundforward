"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { coMakerError } from "@/lib/co-makers";
import { createClient } from "@/lib/supabase/server";

function go(path: string, kind: "error" | "success", message: string): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`);
}

export async function reviewVerification(borrowerId: string, approve: boolean, formData: FormData) {
  await requireProfile("admin");
  const id = z.uuid().safeParse(borrowerId);
  const reason = z.string().trim().max(500).safeParse(formData.get("reason") || "");
  if (!id.success || !reason.success) go(`/admin/verifications/${borrowerId}`, "error", "Invalid review details");

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_verification", {
    target_borrower_id: id.data,
    approve,
    decision_reason: reason.data || null,
  });
  if (error) go(`/admin/verifications/${borrowerId}`, "error", "Verification decision could not be saved");

  revalidatePath("/admin/verifications");
  revalidatePath("/admin/dashboard");
  go("/admin/verifications", "success", approve ? "Borrower verified" : "Verification rejected");
}

export async function reopenVerification(borrowerId: string, formData: FormData) {
  await requireProfile("admin");
  const parsed = z.object({
    borrowerId: z.uuid(),
    reason: z.string().trim().min(3).max(500),
    confirm: z.literal("on"),
  }).safeParse({ borrowerId, reason: formData.get("reason"), confirm: formData.get("confirmReopen") });
  if (!parsed.success) go(`/admin/verifications/${borrowerId}`, "error", "Enter a reason and confirm that you want to reopen this verification");

  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_verification", {
    target_borrower_id: parsed.data.borrowerId,
    reopen_reason: parsed.data.reason,
  });
  if (error) {
    go(
      `/admin/verifications/${borrowerId}`,
      "error",
      error.code === "FF001"
        ? "This verification cannot be reopened because the borrower has a pending, active, or paid loan"
        : "Verification could not be reopened",
    );
  }

  revalidatePath(`/admin/verifications/${borrowerId}`);
  revalidatePath("/admin/verifications");
  revalidatePath("/admin/dashboard");
  go(`/admin/verifications/${borrowerId}`, "success", "Verification reopened for admin review");
}

export async function verifyManualCoMaker(loanId: string, formData: FormData) {
  await requireProfile("admin");
  if (!z.uuid().safeParse(loanId).success) redirect("/admin/loans");
  const path = `/admin/loans/${loanId}`;
  const common = z.object({ consent_ref: z.string().trim().min(3).max(200), checked_good_standing: z.literal("on") })
    .safeParse({ consent_ref: formData.get("consentReference"), checked_good_standing: formData.get("confirmGoodStanding") });
  if (!common.success) go(path, "error", "Confirm identity and good standing, and enter the signed consent reference");
  const historyId = formData.get("historyId");
  if (historyId !== null && !z.uuid().safeParse(historyId).success) go(path, "error", "Choose a valid saved record");
  const record = z.object({ prior_lender: z.string().trim().min(2).max(120), prior_principal: z.coerce.number().min(0.01).max(9_999_999_999.99), prior_started: z.iso.date(), prior_settled: z.iso.date(), evidence_ref: z.string().trim().min(3).max(200) })
    .safeParse({ prior_lender: formData.get("lender"), prior_principal: formData.get("priorAmount"), prior_started: formData.get("loanStarted"), prior_settled: formData.get("loanSettled"), evidence_ref: formData.get("evidenceReference") });
  if (!historyId && !record.success) go(path, "error", "Enter the lender, previous amount, dates, and hard-copy evidence reference");
  const supabase = await createClient();
  const { error } = await supabase.rpc("verify_manual_co_maker", {
    target_loan_id: loanId, existing_history_id: historyId,
    prior_lender: null, prior_principal: null, prior_started: null, prior_settled: null, evidence_ref: null,
    ...(!historyId && record.success ? record.data : {}),
    consent_ref: common.data.consent_ref, checked_good_standing: true,
  });
  if (error) go(path, "error", coMakerError(error.code) ?? "Could not verify the manual co-maker");
  revalidatePath(path);
  go(path, "success", "Manual co-maker verified. You can now decide the loan.");
}

export async function decideLoan(loanId: string, approve: boolean, formData: FormData) {
  await requireProfile("admin");
  const id = z.uuid().safeParse(loanId);
  const reason = z.string().trim().max(500).safeParse(formData.get("reason") || "");
  if (!id.success || !reason.success) go(`/admin/loans/${loanId}`, "error", "Invalid decision details");

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_loan", {
    target_loan_id: id.data,
    approve,
    decision_reason: reason.data || null,
  });
  if (error) go(`/admin/loans/${loanId}`, "error", coMakerError(error.code) ?? "Loan decision could not be saved");

  revalidatePath("/admin/loans");
  revalidatePath("/admin/dashboard");
  go(`/admin/loans/${loanId}`, "success", approve ? "Loan approved and schedule created" : "Loan rejected");
}

export async function recordPayment(loanId: string, formData: FormData) {
  await requireProfile("admin");
  const parsed = z.object({
    loanId: z.uuid(),
    requestId: z.uuid(),
    amount: z.coerce.number().positive(),
    paymentDate: z.iso.date(),
    reference: z.string().trim().max(200).optional(),
  }).safeParse({
    loanId,
    requestId: formData.get("requestId"),
    amount: formData.get("amount"),
    paymentDate: formData.get("paymentDate"),
    reference: formData.get("reference") || undefined,
  });

  if (!parsed.success) go(`/admin/loans/${loanId}`, "error", "Enter valid payment details");

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_payment", {
    target_loan_id: parsed.data.loanId,
    payment_request_id: parsed.data.requestId,
    payment_amount: parsed.data.amount,
    paid_on: parsed.data.paymentDate,
    payment_reference: parsed.data.reference || null,
  });
  if (error) go(`/admin/loans/${loanId}`, "error", "Payment could not be recorded. Check the amount, date, and outstanding balance");

  revalidatePath(`/admin/loans/${loanId}`);
  revalidatePath("/admin/dashboard");
  go(`/admin/loans/${loanId}`, "success", "Payment recorded and allocated");
}
