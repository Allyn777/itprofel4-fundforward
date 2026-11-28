import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { z } from "zod";
import { reviewVerification } from "@/app/(admin)/admin/actions";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { ReopenVerificationForm } from "@/components/reopen-verification-form";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const labels: Record<string, string> = {
  id_front: "Valid ID · front",
  id_back: "Valid ID · back",
  profile_photo: "1×1 profile photo",
};

export default async function VerificationReviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requireProfile("admin");
  const [{ id }, messages, supabase] = await Promise.all([params, searchParams, createClient()]);
  if (!z.uuid().safeParse(id).success) notFound();

  const [borrowerResult, documentResult] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, address, date_of_birth, occupation, verification_status, updated_at").eq("id", id).eq("role", "borrower").maybeSingle(),
    supabase.from("verification_documents").select("document_type, storage_path").eq("borrower_id", id),
  ]);
  if (borrowerResult.error || documentResult.error) throw new Error("Unable to load verification", { cause: borrowerResult.error ?? documentResult.error });
  const borrower = borrowerResult.data;
  if (!borrower) notFound();
  const documents = documentResult.data;
  const urls = documents.length
    ? await supabase.storage.from("borrower-verification").createSignedUrls(documents.map((document) => document.storage_path), 300)
    : null;
  const previews = new Map(urls?.data?.map((item) => [item.path, item.signedUrl]));
  const canApprove = documents.length === 3 && documents.every((document) => previews.get(document.storage_path));

  return (
    <>
      <PageHeading eyebrow="Verification review" title={borrower.full_name} description={`Updated ${formatDate(borrower.updated_at)}`} action={<StatusPill label={labelStatus(borrower.verification_status)} tone={statusTone(borrower.verification_status)} />} />
      <FlashMessage {...messages} />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="grid gap-6">
          <section className="card p-5 sm:p-6">
            <h2 className="font-bold">Borrower details</h2>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              {[["Full name", borrower.full_name], ["Contact number", borrower.phone], ["Date of birth", formatDate(borrower.date_of_birth)], ["Occupation", borrower.occupation], ["Complete address", borrower.address]].map(([label, value], index) => (
                <div key={label} className={index === 4 ? "sm:col-span-2" : ""}><dt className="text-xs text-[#667085]">{label}</dt><dd className="mt-1 text-sm font-semibold">{value || "Not provided"}</dd></div>
              ))}
            </dl>
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="font-bold">Submitted images</h2>
            {documents.length ? <div className="mt-5 grid gap-4 sm:grid-cols-3">{documents.map((document) => {
              const url = previews.get(document.storage_path);
              const label = labels[document.document_type];
              return <article key={document.document_type} className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-[#f8fafc]"><div className="relative grid aspect-[4/3] place-items-center">{url ? <Image src={url} alt={label} fill unoptimized className="object-contain" /> : <p className="p-3 text-center text-sm text-[#667085]">Preview unavailable</p>}</div><p className="border-t border-[#e4e7ec] p-3 text-center text-sm font-bold">{label}</p></article>;
            })}</div> : <p className="mt-5 text-sm text-[#667085]">No documents uploaded.</p>}
          </section>
        </div>
        <aside className="card h-fit p-5 sm:p-6">
          {borrower.verification_status === "verified" ? <ReopenVerificationForm borrowerId={borrower.id} /> : borrower.verification_status === "pending" ? (
            <>
              <h2 className="font-bold">Make a decision</h2>
              <p className="mt-2 text-sm text-[#667085]">Review all three documents before approving.</p>
              <form className="mt-4 grid gap-3">
                <div className="field"><label htmlFor="decision-reason">Reason (required for rejection)</label><textarea className="input" name="reason" id="decision-reason" maxLength={500} /></div>
                <button formAction={reviewVerification.bind(null, id, true)} disabled={!canApprove} className="btn btn-primary"><CheckCircle2 className="size-4" /> Approve verification</button>
                <button formAction={reviewVerification.bind(null, id, false)} className="btn btn-secondary text-[#b42318]"><XCircle className="size-4" /> Reject verification</button>
              </form>
            </>
          ) : <p className="text-sm text-[#667085]">This verification is not awaiting review.</p>}
        </aside>
      </div>
    </>
  );
}
