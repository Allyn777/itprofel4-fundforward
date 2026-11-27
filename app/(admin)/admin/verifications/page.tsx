import { ArrowRight, UsersRound } from "lucide-react";
import Link from "next/link";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Borrower = { id: string; full_name: string; verification_status: string; updated_at: string };

export default async function VerificationsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireProfile("admin");
  const [messages, supabase] = await Promise.all([searchParams, createClient()]);
  const { data, error } = await supabase.from("profiles").select("id, full_name, verification_status, updated_at").eq("role", "borrower").order("updated_at", { ascending: false }).returns<Borrower[]>();
  if (error) throw new Error("Unable to load borrower verifications", { cause: error });
  const borrowers = data || [];
  return <><PageHeading eyebrow="Manual review" title="Borrower verifications" description="Review submitted profile details and private document previews." /><FlashMessage {...messages} /><section className="card overflow-hidden">{borrowers.length === 0 ? <div className="p-10 text-center"><UsersRound className="mx-auto size-8 text-[#98a2b3]" /><p className="mt-3 text-sm text-[#667085]">No borrower accounts found.</p></div> : <div className="divide-y divide-[#e4e7ec]">{borrowers.map((person) => <div key={person.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 p-4 sm:grid-cols-[auto_1fr_160px_120px_40px] sm:px-6"><span className="grid size-10 place-items-center rounded-full bg-[#eff6ff] text-xs font-bold text-[#175cd3]">{person.full_name.split(" ").map((name) => name[0]).join("").slice(0, 2)}</span><div><p className="text-sm font-bold">{person.full_name}</p><p className="text-xs text-[#667085] sm:hidden">Updated {formatDate(person.updated_at)}</p></div><p className="hidden text-sm text-[#475467] sm:block">{formatDate(person.updated_at)}</p><StatusPill label={labelStatus(person.verification_status)} tone={statusTone(person.verification_status)} /><Link href={`/admin/verifications/${person.id}`} aria-label={`Review ${person.full_name}`} className="btn btn-ghost !size-9 !min-h-9 !p-0"><ArrowRight className="size-4" /></Link></div>)}</div>}</section></>;
}
