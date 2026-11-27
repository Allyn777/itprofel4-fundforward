import { ArrowRight, CalendarDays, CircleDollarSign, Clock3, FileCheck2, WalletCards } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/stat-card";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMoney, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Loan = { id: string; principal: string; total_payable: string; term_months: number; status: string; created_at: string };
type Payment = { loan_id: string; amount: string; payment_date: string };

export default async function BorrowerDashboard() {
  const profile = await requireProfile("borrower");
  const supabase = await createClient();
  const [loanResult, paymentResult] = await Promise.all([
    supabase.from("loans").select("id, principal, total_payable, term_months, status, created_at").order("created_at", { ascending: false }).returns<Loan[]>(),
    supabase.from("payments").select("loan_id, amount, payment_date").returns<Payment[]>(),
  ]);
  if (loanResult.error) throw new Error("Unable to load your loan summary", { cause: loanResult.error });
  if (paymentResult.error) throw new Error("Unable to load your payment summary", { cause: paymentResult.error });
  const loans = loanResult.data || [];
  const payments = paymentResult.data || [];
  const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const approvedIds = new Set(loans.filter((loan) => loan.status === "approved").map((loan) => loan.id));
  const approvedPaidTotal = payments.filter((payment) => approvedIds.has(payment.loan_id)).reduce((sum, payment) => sum + Number(payment.amount), 0);
  const outstanding = loans.filter((loan) => loan.status === "approved").reduce((sum, loan) => sum + Number(loan.total_payable), 0) - approvedPaidTotal;
  const currentLoan = loans.find((loan) => loan.status === "approved") || loans[0];
  const currentPaid = currentLoan ? payments.filter((payment) => payment.loan_id === currentLoan.id).reduce((sum, payment) => sum + Number(payment.amount), 0) : 0;
  const progress = currentLoan ? Math.min(100, Math.round((currentPaid / Number(currentLoan.total_payable)) * 100)) : 0;

  return <><PageHeading eyebrow="Borrower overview" title={`Welcome, ${profile.full_name.split(" ")[0]}`} description="Follow your verification, loan application, and repayment activity from one place." action={profile.verification_status === "verified" ? <Link href="/borrower/loans/new" className="btn btn-primary">Apply for a loan <ArrowRight className="size-4" /></Link> : undefined} />{profile.verification_status !== "verified" ? <section className="mb-6 overflow-hidden rounded-2xl border border-[#bfdbfe] bg-[#eff6ff] p-5 sm:p-6"><div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-[#175cd3] shadow-sm"><FileCheck2 className="size-5" /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-[#15345d]">Borrower verification</h2><StatusPill label={labelStatus(profile.verification_status)} tone={statusTone(profile.verification_status)} /></div><p className="mt-1 max-w-xl text-sm leading-6 text-[#475467]">Verification must be approved before the backend accepts a loan application.</p></div></div><Link href="/borrower/verification" className="btn btn-primary shrink-0">Open verification</Link></div></section> : null}<section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Outstanding balance" value={formatMoney(Math.max(0, outstanding))} detail="Across approved loans" icon={CircleDollarSign} tone="blue" /><StatCard label="Verification" value={labelStatus(profile.verification_status)} detail="Identity review status" icon={CalendarDays} tone={profile.verification_status === "verified" ? "green" : "amber"} /><StatCard label="Total paid" value={formatMoney(paidTotal)} detail={`${payments.length} payment records`} icon={WalletCards} tone="green" /><StatCard label="Applications" value={String(loans.length)} detail={`${loans.filter((loan) => loan.status === "pending").length} pending decisions`} icon={Clock3} tone="slate" /></section><section className="mt-6"><article className="card overflow-hidden"><div className="flex items-center justify-between border-b border-[#e4e7ec] p-5 sm:px-6"><div><h2 className="font-bold">Latest loan</h2><p className="mt-1 text-xs text-[#667085]">Most recent application</p></div>{currentLoan ? <StatusPill label={labelStatus(currentLoan.status)} tone={statusTone(currentLoan.status)} /> : null}</div>{currentLoan ? <div className="p-5 sm:p-6"><div className="grid gap-5 sm:grid-cols-3"><div><p className="text-xs text-[#667085]">Principal</p><p className="mt-1 text-lg font-bold">{formatMoney(currentLoan.principal)}</p></div><div><p className="text-xs text-[#667085]">Term</p><p className="mt-1 text-lg font-bold">{currentLoan.term_months} months</p></div><div><p className="text-xs text-[#667085]">Applied</p><p className="mt-1 text-lg font-bold">{formatDate(currentLoan.created_at)}</p></div></div>{currentLoan.status === "approved" ? <div className="mt-6"><div className="mb-2 flex justify-between text-xs"><span className="font-semibold text-[#344054]">Repayment progress</span><span className="text-[#667085]">{progress}% paid</span></div><div className="h-2 overflow-hidden rounded-full bg-[#e4e7ec]"><div className="h-full rounded-full bg-[#1570ef]" style={{ width: `${progress}%` }} /></div></div> : null}<Link href={`/borrower/loans/${currentLoan.id}`} className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#175cd3]">View loan details <ArrowRight className="size-4" /></Link></div> : <div className="p-10 text-center"><p className="text-sm text-[#667085]">No loan applications yet.</p></div>}</article></section></>;
}
