import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckCircle2, FileImage, XCircle } from "lucide-react";
import { reviewVerification } from "@/app/(admin)/admin/actions";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Borrower = { id: string; full_name: string; phone: string | null; address: string | null; date_of_birth: string | null; occupation: string | null; verification_status: string; updated_at: string };
type Document = { document_type: string; storage_path: string };

const labels: Record<string, string> = { id_front: "Valid ID · front", id_back: "Valid ID · back", profile_photo: "1×1 profile photo" };

export default async function VerificationReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireProfile("admin");
  const [{ id }, messages, supabase] = await Promise.all([params, searchParams, createClient()]);
  const [borrowerResult, documentResult] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, address, date_of_birth, occupation, verification_status, updated_at").eq("id", id).eq("role", "borrower").maybeSingle<Borrower>(),
    supabase.from("verification_documents").select("document_type, storage_path").eq("borrower_id", id).returns<Document[]>(),
  ]);
  if (borrowerResult.error) throw new Error("Unable to load the borrower", { cause: borrowerResult.error });
  if (documentResult.error) throw new Error("Unable to load verification documents", { cause: documentResult.error });
  const borrower = borrowerResult.data;
  const documents = documentResult.data;
  if (!borrower) notFound();
  const previews = await Promise.all((documents || []).map(async (document) => {
    const { data, error } = await supabase.storage.from("borrower-verification").createSignedUrl(document.storage_path, 300);
    if (error) throw new Error("Unable to load a verification image", { cause: error });
    return { ...document, signedUrl: data?.signedUrl };
  }));
  const canReview = borrower.verification_status === "pending";

  return <><PageHeading eyebrow="Verification review" title={borrower.full_name} description={`Updated ${formatDate(borrower.updated_at)}`} action={<StatusPill label={labelStatus(borrower.verification_status)} tone={statusTone(borrower.verification_status)} />} /><FlashMessage {...messages} /><div className="grid gap-6 xl:grid-cols-[1fr_340px]"><div className="grid gap-6"><section className="card p-5 sm:p-6"><h2 className="font-bold">Borrower details</h2><dl className="mt-5 grid gap-5 sm:grid-cols-2">{[["Full name", borrower.full_name], ["Contact number", borrower.phone || "Not provided"], ["Date of birth", formatDate(borrower.date_of_birth)], ["Occupation", borrower.occupation || "Not provided"], ["Complete address", borrower.address || "Not provided"]].map(([term, value], index) => <div key={term} className={index === 4 ? "sm:col-span-2" : ""}><dt className="text-xs text-[#667085]">{term}</dt><dd className="mt-1 text-sm font-semibold">{value}</dd></div>)}</dl></section><section className="card p-5 sm:p-6"><h2 className="font-bold">Submitted images</h2>{previews.length ? <div className="mt-5 grid gap-4 sm:grid-cols-3">{previews.map((document) => <article key={document.document_type} className="overflow-hidden rounded-xl border border-[#e4e7ec] bg-[#f8fafc]"><div className="relative aspect-[4/3]">{document.signedUrl ? <Image src={document.signedUrl} alt={labels[document.document_type]} fill className="object-contain" sizes="(min-width: 640px) 30vw, 100vw" /> : <FileImage className="absolute inset-0 m-auto size-8 text-[#98a2b3]" />}</div><p className="border-t border-[#e4e7ec] p-3 text-center text-sm font-bold">{labels[document.document_type]}</p></article>)}</div> : <p className="mt-5 text-sm text-[#667085]">No documents uploaded.</p>}</section></div><aside className="card h-fit p-5 sm:p-6"><h2 className="font-bold">Make a decision</h2><p className="mt-2 text-xs leading-5 text-[#667085]">Confirm that the submitted demo details and images are complete and consistent.</p>{canReview ? <form className="mt-5"><div className="field"><label htmlFor="review-note">Review note or rejection reason</label><textarea id="review-note" name="reason" className="input min-h-28 resize-y" placeholder="Required when rejecting" /></div><div className="mt-5 grid gap-3"><button formAction={reviewVerification.bind(null, id, true)} className="btn btn-primary bg-[#067647] hover:bg-[#05603a]"><CheckCircle2 className="size-4" />Approve verification</button><button formAction={reviewVerification.bind(null, id, false)} className="btn border border-[#fecdca] bg-white text-[#b42318]"><XCircle className="size-4" />Reject submission</button></div></form> : <p className="mt-5 rounded-lg bg-[#f2f4f7] p-3 text-sm text-[#475467]">This submission has already been decided.</p>}</aside></div></>;
}
