import { UsersRound } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Borrower = { id: string; full_name: string; phone: string | null; verification_status: string; created_at: string };

export default async function BorrowersPage() {
  await requireProfile("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name, phone, verification_status, created_at").eq("role", "borrower").order("created_at", { ascending: false }).returns<Borrower[]>();
  if (error) throw new Error("Unable to load borrowers", { cause: error });
  const borrowers = data || [];
  return <><PageHeading eyebrow="Accounts" title="Borrowers" description="View borrower profiles and their current verification state." /><section className="card overflow-hidden">{borrowers.length === 0 ? <p className="p-10 text-center text-sm text-[#667085]">No borrowers have registered.</p> : <div className="divide-y divide-[#e4e7ec]">{borrowers.map((borrower) => <div key={borrower.id} className="flex items-center gap-4 p-4 sm:px-6"><span className="grid size-10 place-items-center rounded-full bg-[#f2f4f7] text-[#475467]"><UsersRound className="size-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{borrower.full_name}</p><p className="truncate text-xs text-[#667085]">{borrower.phone || "No phone"} · Joined {formatDate(borrower.created_at)}</p></div><StatusPill label={labelStatus(borrower.verification_status)} tone={statusTone(borrower.verification_status)} /></div>)}</div>}</section></>;
}
