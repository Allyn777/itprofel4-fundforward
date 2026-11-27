import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { FlashMessage } from "@/components/flash-message";
import { LoanApplicationForm } from "@/components/loan-application-form";
import { PageHeading } from "@/components/page-heading";
import { requireProfile } from "@/lib/auth";

export default async function NewLoanPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [profile, messages] = await Promise.all([requireProfile("borrower"), searchParams]);
  return <><PageHeading eyebrow="New application" title="Apply for a loan" description="Review the illustrative cost before submitting your request." /><FlashMessage {...messages} />{profile.verification_status === "verified" ? <LoanApplicationForm /> : <section className="card mx-auto max-w-xl p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-[#fffaeb] text-[#b54708]"><LockKeyhole className="size-5" /></span><h2 className="mt-4 text-lg font-bold">Verification required</h2><p className="mt-2 text-sm leading-6 text-[#667085]">Your identity review must be approved before the backend will accept a loan application.</p><Link href="/borrower/verification" className="btn btn-primary mt-6">Open verification</Link></section>}</>;
}
