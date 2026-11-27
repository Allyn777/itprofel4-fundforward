import { VerificationForm } from "@/components/verification-form";
import { PageHeading } from "@/components/page-heading";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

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

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [messages, profile, supabase] = await Promise.all([searchParams, requireProfile("borrower"), createClient()]);
  const { data: documents, error } = await supabase
    .from("verification_documents")
    .select("document_type, storage_path")
    .eq("borrower_id", profile.id)
    .returns<Document[]>();
  if (error) throw new Error("Unable to load verification documents", { cause: error });

  return (
    <>
      <PageHeading
        eyebrow="Identity review"
        title="Complete your verification"
        description="Provide accurate details and three separate images. An administrator will review your submission manually."
      />
      <VerificationForm profile={profile as Profile} documents={documents || []} error={messages.error} success={messages.success} />
    </>
  );
}
