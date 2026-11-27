"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileImage, Info, UploadCloud } from "lucide-react";
import Image from "next/image";
import { submitVerification } from "@/app/(borrower)/borrower/actions";
import { FlashMessage } from "@/components/flash-message";
const uploads = [
  { type: "id_front", field: "idFront", title: "Valid ID · front", description: "Upload the front side clearly." },
  { type: "id_back", field: "idBack", title: "Valid ID · back", description: "Upload the back side clearly." },
  { type: "profile_photo", field: "profilePhoto", title: "1×1 profile photo", description: "Use a recent front-facing photo." },
] as const;

type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  date_of_birth: string | null;
  occupation: string | null;
  role: string;
  verification_status: string;
  verification_rejection_reason: string | null;
};

type Document = { document_type: string; storage_path: string };

export function VerificationForm({
  profile,
  documents,
  error,
  success,
}: {
  profile: Profile;
  documents: Document[];
  error?: string;
  success?: string;
}) {
  const completed = useMemo(() => new Set((documents || []).map((d) => d.document_type)), [documents]);
  const editable = ["unsubmitted", "rejected"].includes(profile.verification_status || "");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const previewUrls = useRef<Record<string, string>>({});

  useEffect(() => {
    const urls = previewUrls.current;
    return () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const handleFileChange = (type: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    const previousUrl = previewUrls.current[type];
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const nextUrl = file ? URL.createObjectURL(file) : "";
    if (nextUrl) previewUrls.current[type] = nextUrl;
    else delete previewUrls.current[type];
    setPreviews((current) => ({ ...current, [type]: nextUrl }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    const formData = new FormData(event.currentTarget as HTMLFormElement);
    try {
      await submitVerification(formData);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <FlashMessage error={error} success={success} />
      {profile.verification_rejection_reason ? (
        <p className="mb-6 rounded-lg border border-[#fecdca] bg-[#fef3f2] p-4 text-sm text-[#b42318]"><strong>Rejection reason:</strong> {profile.verification_rejection_reason}</p>
      ) : null}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-4 text-sm text-[#344054]">
        <Info className="mt-0.5 size-5 shrink-0 text-[#175cd3]" />
        <p>{editable ? "Use fictional or sample documents for this classroom demo. JPEG or PNG only, up to 5 MB each." : "Submitted identity details are read-only while approved or under review."}</p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit} className="grid gap-6">
          <fieldset disabled={!editable} className="grid gap-6 disabled:opacity-75">
            <section className="card p-5 sm:p-6">
              <div className="mb-5"><h2 className="font-bold">Personal information</h2><p className="mt-1 text-xs text-[#667085]">These details must match the submitted sample ID.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field sm:col-span-2"><label htmlFor="verify-name">Full name</label><input id="verify-name" name="fullName" className="input" defaultValue={profile.full_name} required /></div>
                <div className="field"><label htmlFor="verify-phone">Contact number</label><input id="verify-phone" name="phone" className="input" defaultValue={profile.phone || ""} required /></div>
                <div className="field"><label htmlFor="birth-date">Date of birth</label><input id="birth-date" name="dateOfBirth" type="date" className="input" defaultValue={profile.date_of_birth || ""} required /></div>
                <div className="field sm:col-span-2"><label htmlFor="address">Complete address</label><textarea id="address" name="address" className="input min-h-24 resize-y" defaultValue={profile.address || ""} required /></div>
                <div className="field sm:col-span-2"><label htmlFor="occupation">Occupation <span className="font-normal text-[#667085]">(optional)</span></label><input id="occupation" name="occupation" className="input" defaultValue={profile.occupation || ""} /></div>
              </div>
            </section>
            <section className="card p-5 sm:p-6">
              <div className="mb-5"><h2 className="font-bold">Required images</h2><p className="mt-1 text-xs text-[#667085]">Previews appear below each upload. Previously uploaded images may be replaced before resubmission.</p></div>
              <div className="grid gap-4 md:grid-cols-3">
                {uploads.map((upload) => {
                  const hasPreview = Boolean(previews[upload.type]) || completed.has(upload.type);
                  return (
                    <label key={upload.type} className="group flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#98a2b3] bg-[#f8fafc] p-4 text-center hover:border-[#1570ef] hover:bg-[#eff6ff]">
                      <input type="file" name={upload.field} accept="image/jpeg,image/png" className="sr-only" onChange={(e) => handleFileChange(upload.type, e)} />
                      {hasPreview ? (
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-full bg-[#f2f4f7] mb-2 border border-[#e4e7ec]">
                          {previews[upload.type] ? (
                            <Image src={previews[upload.type]} alt={upload.title} width={64} height={64} unoptimized className="size-16 object-cover" />
                          ) : (
                            <FileImage className="size-8 text-[#98a2b3]" />
                          )}
                        </div>
                      ) : (
                        <span className={`grid size-11 place-items-center rounded-full bg-white shadow-sm ${completed.has(upload.type) ? "text-[#067647]" : "text-[#175cd3]"}`}>
                          {completed.has(upload.type) ? <Check className="size-5" /> : <UploadCloud className="size-5" />}
                        </span>
                      )}
                      <strong className="mt-3 block text-sm">{upload.title}</strong>
                      <span className="mt-1 block text-xs leading-5 text-[#667085]">{upload.description}</span>
                      <span className="mt-2 block text-xs font-bold text-[#175cd3]">{completed.has(upload.type) || Boolean(previews[upload.type]) ? "Replace image" : "Choose image"}</span>
                    </label>
                  );
                })}
              </div>
            </section>
          </fieldset>
          {editable ? (
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={submitting}><FileImage className="size-4" />{submitting ? "Submitting..." : "Submit for verification"}</button>
            </div>
          ) : null}
        </form>
        <aside className="card h-fit p-5 sm:p-6">
          <h2 className="font-bold">Submission checklist</h2>
          <div className="mt-5 grid gap-4">
            {["Personal information", ...uploads.map((u) => u.title)].map((item, index) => {
              const done = index === 0 ? Boolean(profile.address && profile.date_of_birth && profile.phone) : completed.has(uploads[index - 1].type) || Boolean(previews[uploads[index - 1].type]);
              return (
                <div key={item} className="flex items-center gap-3">
                  <span className={`grid size-7 place-items-center rounded-full ${done ? "bg-[#ecfdf3] text-[#067647]" : "bg-[#f2f4f7] text-[#667085]"}`}>{done ? <Check className="size-4" /> : index + 1}</span>
                  <span className="text-sm font-medium text-[#344054]">{item}</span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </>
  );
}
