import { ArrowRight, WalletCards } from "lucide-react";
import Link from "next/link";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMoney, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Loan = { id: string; borrower_id: string; principal: string; term_months: number; status: string; created_at: string };
type Borrower = { id: string; full_name: string };

export default async function AdminLoansPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireProfile("admin");
  const [messages, supabase] = await Promise.all([searchParams, createClient()]);
  const [loanResult, profileResult] = await Promise.all([
    supabase.from("loans").select("id, borrower_id, principal, term_months, status, created_at").order("created_at", { ascending: false }).returns<Loan[]>(),
    supabase.from("profiles").select("id, full_name").eq("role", "borrower").returns<Borrower[]>(),
  ]);
  if (loanResult.error) throw new Error("Unable to load loan records", { cause: loanResult.error });
  if (profileResult.error) throw new Error("Unable to load borrower names", { cause: profileResult.error });
  const names = new Map((profileResult.data || []).map((profile) => [profile.id, profile.full_name]));
  const loans = loanResult.data || [];
  return <><PageHeading eyebrow="Portfolio" title="Loan records" description="Review applications and manage approved loan repayments." /><FlashMessage {...messages} /><section className="card overflow-hidden">{loans.length === 0 ? <div className="p-10 text-center"><WalletCards className="mx-auto size-8 text-[#98a2b3]" /><p className="mt-3 text-sm text-[#667085]">No loan applications found.</p></div> : <><div className="hidden grid-cols-[1.2fr_.8fr_.8fr_.7fr_40px] gap-4 border-b border-[#e4e7ec] bg-[#f8fafc] px-6 py-3 text-xs font-bold uppercase tracking-wide text-[#667085] md:grid"><span>Borrower</span><span>Principal</span><span>Term</span><span>Status</span><span /></div><div className="divide-y divide-[#e4e7ec]">{loans.map((loan) => <div key={loan.id} className="grid grid-cols-2 gap-4 p-5 md:grid-cols-[1.2fr_.8fr_.8fr_.7fr_40px] md:items-center md:px-6"><div className="col-span-2 md:col-span-1"><p className="text-sm font-bold">{names.get(loan.borrower_id) || "Borrower"}</p><p className="text-xs text-[#667085]">Applied {formatDate(loan.created_at)}</p></div><p className="text-sm font-semibold">{formatMoney(loan.principal)}</p><p className="text-sm text-[#475467]">{loan.term_months} months</p><StatusPill label={labelStatus(loan.status)} tone={statusTone(loan.status)} /><Link href={`/admin/loans/${loan.id}`} className="btn btn-ghost !size-9 !min-h-9 !p-0" aria-label="Open loan"><ArrowRight className="size-4" /></Link></div>)}</div></>}</section></>;
}
