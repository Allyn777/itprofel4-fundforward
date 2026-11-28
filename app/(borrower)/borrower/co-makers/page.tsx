import { respondToCoMaker } from "@/app/(borrower)/borrower/actions";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { listCoMakerRequests } from "@/lib/co-maker-queries";
import { formatMoney, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function CoMakerRequestsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireProfile("borrower");
  const [supabase, messages] = await Promise.all([createClient(), searchParams]);
  const { requests, error } = await listCoMakerRequests(supabase);
  return (
    <>
      <PageHeading eyebrow="Borrower portal" title="Co-maker requests" description="Review invitations to vouch for another borrower using your existing verified account." />
      <FlashMessage {...messages} />
      {error ? <p role="alert" className="card p-5">Co-maker requests could not be loaded.</p> : !requests.length ? (
        <p className="card p-5 text-sm text-[#475467]">You have no co-maker invitations.</p>
      ) : <div className="grid gap-4">{requests.map((request) => (
        <section key={request.id} className="card space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">{request.applicant_name}</h2>
            <StatusPill label={request.status === "pending" && request.loan_status !== "pending" ? "Closed" : labelStatus(request.status)} tone={statusTone(request.status)} />
          </div>
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            <div><dt className="text-[#475467]">Loan amount</dt><dd className="font-semibold">{formatMoney(request.principal)}</dd></div>
            <div><dt className="text-[#475467]">Term</dt><dd className="font-semibold">{request.term_months} months</dd></div>
            <div><dt className="text-[#475467]">Total payable</dt><dd className="font-semibold">{formatMoney(request.total_payable)}</dd></div>
            <div><dt className="text-[#475467]">Estimated monthly</dt><dd className="font-semibold">{formatMoney(request.total_payable / request.term_months)}</dd></div>
          </dl>
          <p className="text-sm [overflow-wrap:anywhere]"><strong>Purpose:</strong> {request.purpose}</p>
          {request.status === "pending" && request.loan_status === "pending" ? (
            <form action={respondToCoMaker.bind(null, request.id)} className="grid gap-3">
              <p className="rounded-lg bg-[#eff6ff] p-3 text-sm text-[#344054]">By accepting, you agree to be listed as this borrower’s co-maker in the FundFlow classroom demo. No new ID is needed and no real financial obligation is created.</p>
              <div className="flex flex-wrap gap-2"><button type="submit" name="response" value="accept" className="btn btn-primary">Accept</button><button type="submit" name="response" value="decline" className="btn btn-secondary">Decline</button></div>
            </form>
          ) : <p className="text-sm text-[#475467]">Loan status: {labelStatus(request.loan_status)}</p>}
        </section>
      ))}</div>}
    </>
  );
}
