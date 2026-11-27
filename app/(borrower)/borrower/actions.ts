"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hasValidImageSignature, isAgeBetween } from "@/lib/validation";

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  address: z.string().trim().min(8).max(300),
  dateOfBirth: z.iso.date().refine(
    (value) => isAgeBetween(value, 18, 100),
    "Borrower must be between 18 and 100 years old",
  ),
  occupation: z.string().trim().max(100).optional(),
});

const loanSchema = z.object({
  principal: z.coerce.number().min(1000).max(50000),
  termMonths: z.coerce.number().refine((value) => [3, 6, 12].includes(value)),
  purpose: z.string().trim().min(3).max(500),
});

function go(path: string, kind: "error" | "success", message: string): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`);
}

async function validateImage(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return null;
  if (!(["image/jpeg", "image/png"] as string[]).includes(value.type)) {
    throw new Error("Images must be JPEG or PNG files");
  }
  if (value.size > 5 * 1024 * 1024) {
    throw new Error("Each image must be 5 MB or smaller");
  }
  const signature = new Uint8Array(await value.slice(0, 8).arrayBuffer());
  if (!hasValidImageSignature(value.type, signature)) {
    throw new Error("The uploaded file content is not a valid JPEG or PNG image");
  }
  return value;
}

export async function submitVerification(formData: FormData) {
  const profile = await requireProfile("borrower");
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    dateOfBirth: formData.get("dateOfBirth"),
    occupation: formData.get("occupation") || undefined,
  });

  if (!parsed.success) go("/borrower/verification", "error", "Complete all required personal information");

  const supabase = await createClient();
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      address: parsed.data.address,
      date_of_birth: parsed.data.dateOfBirth,
      occupation: parsed.data.occupation || null,
    })
    .eq("id", profile.id);

  if (profileError) go("/borrower/verification", "error", "Unable to save personal information");

  const documents = [
    ["id_front", "idFront"],
    ["id_back", "idBack"],
    ["profile_photo", "profilePhoto"],
  ] as const;

  try {
    for (const [documentType, fieldName] of documents) {
      const file = await validateImage(formData.get(fieldName));
      if (!file) continue;

      const extension = file.type === "image/png" ? "png" : "jpg";
      const storagePath = `${profile.id}/${documentType}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("borrower-verification")
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("Unable to upload a verification image");

      const { data: oldPath, error: documentError } = await supabase.rpc(
        "register_verification_document",
        { requested_document_type: documentType, requested_storage_path: storagePath },
      );

      if (documentError) {
        await supabase.storage.from("borrower-verification").remove([storagePath]);
        throw new Error("Unable to save verification document details");
      }

      if (typeof oldPath === "string" && oldPath) {
        await supabase.storage.from("borrower-verification").remove([oldPath]);
      }
    }
  } catch (error) {
    go("/borrower/verification", "error", error instanceof Error ? error.message : "Image upload failed");
  }

  const { error: submitError } = await supabase.rpc("submit_verification");
  if (submitError) go("/borrower/verification", "error", "Verification could not be submitted. Check all required details and images");

  revalidatePath("/borrower", "layout");
  go("/borrower/verification", "success", "Verification submitted for admin review");
}

export async function submitLoan(formData: FormData) {
  await requireProfile("borrower");
  const parsed = loanSchema.safeParse({
    principal: formData.get("principal"),
    termMonths: formData.get("termMonths"),
    purpose: formData.get("purpose"),
  });

  if (!parsed.success) go("/borrower/loans/new", "error", "Enter a valid amount, term, and purpose");

  const supabase = await createClient();
  const { data: loanId, error } = await supabase.rpc("submit_loan", {
    requested_principal: parsed.data.principal,
    requested_purpose: parsed.data.purpose,
    requested_term_months: parsed.data.termMonths,
  });

  if (error || !loanId) go("/borrower/loans/new", "error", "Loan application could not be submitted");
  revalidatePath("/borrower/loans");
  redirect(`/borrower/loans/${loanId}?success=Application+submitted`);
}

export async function updateProfile(formData: FormData) {
  const profile = await requireProfile("borrower");
  if (!["unsubmitted", "rejected"].includes(profile.verification_status)) {
    go("/borrower/profile", "error", "Verified identity details are locked");
  }
  const parsed = z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(7).max(20),
  }).safeParse({ fullName: formData.get("fullName"), phone: formData.get("phone") });

  if (!parsed.success) go("/borrower/profile", "error", "Enter a valid name and phone number");

  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update({
    full_name: parsed.data.fullName,
    phone: parsed.data.phone,
  }).eq("id", profile.id).select("id").single<{ id: string }>();

  if (error || !data) go("/borrower/profile", "error", "Unable to update profile");
  revalidatePath("/borrower", "layout");
  go("/borrower/profile", "success", "Profile updated");
}
