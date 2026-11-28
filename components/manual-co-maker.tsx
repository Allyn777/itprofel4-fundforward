import { verifyManualCoMaker } from "@/app/(admin)/admin/actions";
import { StatusPill } from "@/components/status-pill";
import { formatDate } from "@/lib/format";

export type ManualCoMakerRecord = {
  full_name: string;
  phone: string | null;
  relationship: string;
  verified: boolean;
  status: string;
  eligible_history: { id: string; lender: string; reference: string; settled_on: string }[];
};

function ConsentFields() {
  return <>
    <label className="field text-sm">Signed consent reference for this application<input className="input" name="consentReference" minLength={3} maxLength={200} required /></label>
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" name="confirmGoodStanding" required />I checked the co-maker’s identity, confirmed they are not the applicant, verified a fully paid loan in good standing, and received their signed consent for this loan.</label>
  </>;
}

export function ManualCoMaker({ id, record, admin }: { id: string; record: ManualCoMakerRecord; admin: boolean }) {
  const awaiting = !record.verified && record.status === "pending";
  return (
    <section className="card mt-6 space-y-4 p-5 sm:p-6" aria-labelledby="manual-co-maker-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="manual-co-maker-heading" className="font-bold">Hard-copy co-maker: {record.full_name}</h2>
        <StatusPill label={record.verified ? "Verified with consent" : awaiting ? "Awaiting manual review" : "Closed without verification"} tone={record.verified ? "success" : awaiting ? "warning" : "neutral"} />
      </div>
      <p className="text-sm text-[#475467]">Relationship: {record.relationship}{record.phone ? ` · Phone: ${record.phone}` : ""}</p>
      {awaiting && <p className="text-sm text-[#475467]">The loan can be approved after an admin verifies a fully paid loan in good standing and confirms signed consent for this application.</p>}
      {admin && awaiting && <>
        {record.eligible_history.length > 0 && <details className="rounded-lg border border-[#e4e7ec] p-4">
          <summary className="cursor-pointer text-sm font-semibold">Reuse verified loan history</summary>
          <form action={verifyManualCoMaker.bind(null, id)} className="mt-4 grid max-w-lg gap-3">
            <label className="field text-sm">Saved record<select name="historyId" className="input" defaultValue="" required>
              <option value="" disabled>Select a matching record</option>
              {record.eligible_history.map((history) => <option key={history.id} value={history.id}>{history.lender} · {formatDate(history.settled_on)} · {history.reference}</option>)}
            </select></label>
            <ConsentFields />
            <button type="submit" className="btn btn-secondary">Verify using saved history</button>
          </form>
        </details>}
        <details open={record.eligible_history.length === 0} className="rounded-lg border border-[#e4e7ec] p-4">
          <summary className="cursor-pointer text-sm font-semibold">Record hard-copy loan history</summary>
          <form action={verifyManualCoMaker.bind(null, id)} className="mt-4 grid max-w-lg gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field text-sm">Previous lender<input name="lender" className="input" minLength={2} maxLength={120} required /></label>
              <label className="field text-sm">Previous loan amount (₱)<input name="priorAmount" className="input" type="number" min="0.01" max="9999999999.99" step="0.01" required /></label>
              <label className="field text-sm">Loan start date<input name="loanStarted" className="input" type="date" required /></label>
              <label className="field text-sm">Date fully repaid<input name="loanSettled" className="input" type="date" required /></label>
            </div>
            <label className="field text-sm">Hard-copy evidence reference<input name="evidenceReference" className="input" minLength={3} maxLength={200} required placeholder="Loan clearance or repayment record reference" /></label>
            <ConsentFields />
            <button type="submit" className="btn btn-primary">Verify hard-copy co-maker</button>
          </form>
        </details>
      </>}
    </section>
  );
}
