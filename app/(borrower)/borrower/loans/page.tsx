import { ArrowRight, Plus, WalletCards } from "lucide-react";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMoney, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type LoanRow = { id: string; principal: string; term_months: number; status: string; created_at: string };

export default async function BorrowerLoansPage() {
  await requireProfile("borrower");
  const supabase = await createClient();
  const { data, error } = await supabase.from("loans").select("id, principal, term_months, status, created_at").order("created_at", { ascending: false }).returns<LoanRow[]>();
  if (error) throw new Error("Unable to load your loans", { cause: error });
  const loans = data || [];
  return <><PageHeading eyebrow="Loan records" title="My loans" description="Track applications, balances, schedules, and recorded payments." action={<Link href="/borrower/loans/new" className="btn btn-primary"><Plus className="size-4" />New application</Link>} /><div className="card overflow-hidden">{loans.length === 0 ? <div className="p-10 text-center"><WalletCards className="mx-auto size-8 text-[#98a2b3]" /><h2 className="mt-3 font-bold">No loan applications yet</h2><p className="mt-1 text-sm text-[#667085]">Verified borrowers can submit their first application.</p></div> : <><div className="hidden grid-cols-[1.2fr_.8fr_.7fr_.8fr_40px] gap-4 border-b border-[#e4e7ec] bg-[#f8fafc] px-6 py-3 text-xs font-bold uppercase tracking-wide text-[#667085] md:grid"><span>Application</span><span>Amount</span><span>Term</span><span>Status</span><span /></div><div className="divide-y divide-[#e4e7ec]">{loans.map((loan) => <div key={loan.id} className="grid grid-cols-2 gap-4 p-5 md:grid-cols-[1.2fr_.8fr_.7fr_.8fr_40px] md:items-center md:px-6"><div className="col-span-2 flex items-center gap-3 md:col-span-1"><span className="grid size-10 place-items-center rounded-lg bg-[#eff6ff] text-[#175cd3]"><WalletCards className="size-5" /></span><div><p className="text-sm font-bold">Personal loan</p><p className="text-xs text-[#667085]">Applied {formatDate(loan.created_at)}</p></div></div><p className="text-sm font-semibold">{formatMoney(loan.principal)}</p><p className="text-sm font-semibold">{loan.term_months} months</p><StatusPill label={labelStatus(loan.status)} tone={statusTone(loan.status)} /><Link href={`/borrower/loans/${loan.id}`} className="btn btn-ghost !size-9 !min-h-9 !p-0" aria-label="View loan"><ArrowRight className="size-4" /></Link></div>)}</div></>}</div></>;
}
