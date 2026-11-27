import { ArrowRight, CircleDollarSign, Clock3, FileCheck2, UsersRound, WalletCards } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { StatCard } from "@/components/stat-card";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Borrower = { id: string; full_name: string; verification_status: string; updated_at: string };
type Loan = { id: string; borrower_id: string; principal: string; total_payable: string; status: string; created_at: string };
type Payment = { loan_id: string; amount: string };

export default async function AdminDashboard() {
  const admin = await requireProfile("admin");
  const supabase = await createClient();
  const [profileResult, loanResult, paymentResult] = await Promise.all([
    supabase.from("profiles").select("id, full_name, verification_status, updated_at").eq("role", "borrower").order("updated_at", { ascending: false }).returns<Borrower[]>(),
    supabase.from("loans").select("id, borrower_id, principal, total_payable, status, created_at").order("created_at", { ascending: false }).returns<Loan[]>(),
    supabase.from("payments").select("loan_id, amount").returns<Payment[]>(),
  ]);
  if (profileResult.error) throw new Error("Unable to load borrower statistics", { cause: profileResult.error });
  if (loanResult.error) throw new Error("Unable to load loan statistics", { cause: loanResult.error });
  if (paymentResult.error) throw new Error("Unable to load payment statistics", { cause: paymentResult.error });
  const borrowers = profileResult.data || [];
  const loans = loanResult.data || [];
  const payments = paymentResult.data || [];
  const pendingBorrowers = borrowers.filter((borrower) => borrower.verification_status === "pending");
  const pendingLoans = loans.filter((loan) => loan.status === "pending");
  const approvedLoans = loans.filter((loan) => loan.status === "approved");
  const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const approvedIds = new Set(approvedLoans.map((loan) => loan.id));
  const approvedPaidTotal = payments.filter((payment) => approvedIds.has(payment.loan_id)).reduce((sum, payment) => sum + Number(payment.amount), 0);
  const outstanding = approvedLoans.reduce((sum, loan) => sum + Number(loan.total_payable), 0) - approvedPaidTotal;
  const names = new Map(borrowers.map((borrower) => [borrower.id, borrower.full_name]));

  return <><PageHeading eyebrow="Administration" title={`Good day, ${admin.full_name.split(" ")[0]}`} description="Review pending borrower requests and monitor the portfolio from one focused workspace." /><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><StatCard label="Borrowers" value={String(borrowers.length)} detail="Registered accounts" icon={UsersRound} tone="slate" /><StatCard label="Pending verification" value={String(pendingBorrowers.length)} detail="Awaiting manual review" icon={FileCheck2} tone="amber" /><StatCard label="Pending loans" value={String(pendingLoans.length)} detail={formatMoney(pendingLoans.reduce((sum, loan) => sum + Number(loan.principal), 0)) + " requested"} icon={Clock3} tone="amber" /><StatCard label="Approved loans" value={String(approvedLoans.length)} detail={`${loans.filter((loan) => loan.status === "paid").length} paid off`} icon={WalletCards} tone="green" /><StatCard label="Outstanding" value={formatMoney(Math.max(0, outstanding))} detail={`${formatMoney(paidTotal)} collected`} icon={CircleDollarSign} tone="blue" /></section><section className="mt-6 grid gap-6 lg:grid-cols-2"><article className="card overflow-hidden"><div className="flex items-center justify-between border-b border-[#e4e7ec] p-5 sm:px-6"><div><h2 className="font-bold">Pending verifications</h2><p className="mt-1 text-xs text-[#667085]">Borrowers awaiting review</p></div><Link href="/admin/verifications" className="text-sm font-bold text-[#175cd3]">View all</Link></div>{pendingBorrowers.length ? <div className="divide-y divide-[#e4e7ec]">{pendingBorrowers.slice(0, 5).map((borrower) => <div key={borrower.id} className="flex items-center gap-3 p-4 sm:px-6"><span className="grid size-10 place-items-center rounded-full bg-[#eff6ff] text-xs font-bold text-[#175cd3]">{borrower.full_name.split(" ").map((name) => name[0]).join("").slice(0, 2)}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{borrower.full_name}</p><p className="text-xs text-[#667085]">Updated {formatDate(borrower.updated_at)}</p></div><StatusPill label="Pending" tone="warning" /><Link href={`/admin/verifications/${borrower.id}`} className="btn btn-ghost !size-9 !min-h-9 !p-0" aria-label="Review verification"><ArrowRight className="size-4" /></Link></div>)}</div> : <p className="p-8 text-center text-sm text-[#667085]">No pending verifications.</p>}</article><article className="card overflow-hidden"><div className="flex items-center justify-between border-b border-[#e4e7ec] p-5 sm:px-6"><div><h2 className="font-bold">Pending loans</h2><p className="mt-1 text-xs text-[#667085]">Applications awaiting a decision</p></div><Link href="/admin/loans" className="text-sm font-bold text-[#175cd3]">View all</Link></div>{pendingLoans.length ? <div className="divide-y divide-[#e4e7ec]">{pendingLoans.slice(0, 5).map((loan) => <div key={loan.id} className="flex items-center gap-3 p-4 sm:px-6"><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{names.get(loan.borrower_id) || "Borrower"}</p><p className="text-xs text-[#667085]">{formatMoney(loan.principal)} · {formatDate(loan.created_at)}</p></div><StatusPill label="Pending" tone="warning" /><Link href={`/admin/loans/${loan.id}`} className="btn btn-ghost !size-9 !min-h-9 !p-0" aria-label="Review loan"><ArrowRight className="size-4" /></Link></div>)}</div> : <p className="p-8 text-center text-sm text-[#667085]">No pending loan applications.</p>}</article></section></>;
}
