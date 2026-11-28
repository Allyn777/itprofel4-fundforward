import type { AppNotification } from "@/components/app-shell";
import type { CurrentProfile } from "@/lib/auth";
import { listCoMakerRequests } from "@/lib/co-maker-queries";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type LoanAlert = {
  id: string;
  principal: string;
  status: string;
  created_at: string;
};

export async function getBorrowerNotifications(profile: CurrentProfile): Promise<AppNotification[]> {
  const notifications: AppNotification[] = [];
  const supabase = await createClient();
  const [loanResult, coMakerResult] = await Promise.all([
    supabase.from("loans").select("id, principal, status, created_at").eq("borrower_id", profile.id)
      .order("created_at", { ascending: false }).limit(3).returns<LoanAlert[]>(),
    listCoMakerRequests(supabase, { include_sent: true }),
  ]);

  if (profile.verification_status === "pending") {
    const { data: verification } = await supabase.from("profiles")
      .select("verification_reopened_at, updated_at").eq("id", profile.id).maybeSingle();
    const reopenedAt = verification?.verification_reopened_at;
    const reopened = reopenedAt && reopenedAt === verification.updated_at;
    notifications.push({
      id: reopened ? `verification-reopened-${reopenedAt}` : "verification-pending",
      title: reopened ? "Verification reopened" : "Verification under review",
      message: reopened ? "An administrator reopened your verification. Your submitted documents are still on file." : "Your identity documents are waiting for an administrator's decision.",
      time: "Current status",
      href: "/borrower/verification",
    });
  } else if (profile.verification_status === "verified") {
    notifications.push({
      id: "verification-verified",
      title: "Verification approved",
      message: "You can now submit a loan application.",
      time: "Current status",
      href: "/borrower/loans/new",
    });
  } else if (profile.verification_status === "rejected") {
    notifications.push({
      id: "verification-rejected",
      title: "Verification needs attention",
      message: profile.verification_rejection_reason || "Review your details and submit your documents again.",
      time: "Action required",
      href: "/borrower/verification",
    });
  }

  for (const request of coMakerResult.requests.filter((item) => item.loan_status === "pending" && (item.incoming ? item.status === "pending" : item.status !== "pending")).slice(0, 5)) {
    if (request.incoming && request.status === "pending") {
      notifications.push({ id: `co-maker-invite-${request.id}`, title: "Co-maker invitation", message: `${request.applicant_name} has asked you to vouch for a loan.`, time: "Action required", href: "/borrower/co-makers" });
    } else if (!request.incoming && request.status !== "pending") {
      notifications.push({ id: `co-maker-${request.id}-${request.status}`, title: `Co-maker invitation ${request.status}`, message: `${request.co_maker_name} ${request.status} your invitation.`, time: "Loan activity", href: `/borrower/loans/${request.loan_id}` });
    }
  }

  for (const loan of loanResult.data ?? []) {
    const statusCopy = {
      pending: ["Loan application received", "Your application is waiting for an administrator's decision."],
      approved: ["Loan approved", `Your ${formatMoney(loan.principal)} loan is ready for repayment.`],
      rejected: ["Loan application declined", "Open the application to review the administrator's decision."],
      paid: ["Loan fully paid", `Your ${formatMoney(loan.principal)} loan has been settled.`],
    }[loan.status];

    if (!statusCopy) continue;
    notifications.push({
      id: `loan-${loan.id}-${loan.status}`,
      title: statusCopy[0],
      message: statusCopy[1],
      time: formatDate(loan.created_at),
      href: `/borrower/loans/${loan.id}`,
    });
  }

  return notifications;
}

export async function getAdminNotifications(): Promise<AppNotification[]> {
  const supabase = await createClient();
  const [verificationResult, loanResult] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "borrower").eq("verification_status", "pending"),
    supabase.from("loans").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const notifications: AppNotification[] = [];

  if (!verificationResult.error && verificationResult.count) {
    notifications.push({
      id: `pending-verifications-${verificationResult.count}`,
      title: "Verifications awaiting review",
      message: `${verificationResult.count} borrower${verificationResult.count === 1 ? " is" : "s are"} waiting for a decision.`,
      time: "Action required",
      href: "/admin/verifications",
    });
  }

  if (!loanResult.error && loanResult.count) {
    notifications.push({
      id: `pending-loans-${loanResult.count}`,
      title: "Loan applications awaiting review",
      message: `${loanResult.count} application${loanResult.count === 1 ? " needs" : "s need"} a decision.`,
      time: "Action required",
      href: "/admin/loans",
    });
  }

  return notifications;
}
