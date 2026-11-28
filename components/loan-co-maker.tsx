import { replaceCoMaker } from "@/app/(borrower)/borrower/actions";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { listCoMakerRequests } from "@/lib/co-maker-queries";
import { labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ManualCoMaker, type ManualCoMakerRecord } from "@/components/manual-co-maker";

export async function LoanCoMaker({ id, role }: { id: string; role: "admin" | "borrower" }) {
  if (!z.uuid().safeParse(id).success) return null;
  await requireProfile(role);
  const supabase = await createClient();
  const [{ requests, error }, manual] = await Promise.all([
    listCoMakerRequests(supabase, { target_loan_id: id }),
    supabase.rpc("get_manual_co_maker", { target_loan_id: id }),
  ]);
  if (manual.data && typeof manual.data === "object") {
    return <ManualCoMaker id={id} record={manual.data as ManualCoMakerRecord} admin={role === "admin"} />;
  }
  if (error) return <p className="card mt-6 p-4 text-sm text-[#475467]">Co-maker status is unavailable.</p>;
  const request = requests[0];
  if (!request) return manual.error ? <p className="card mt-6 p-4 text-sm text-[#475467]">Hard-copy co-maker status is unavailable.</p> : null;

  return (
    <section className="card mt-6 space-y-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Co-maker: {request.co_maker_name}</h2>
        <StatusPill label={labelStatus(request.status)} tone={statusTone(request.status)} />
      </div>
      {request.loan_status === "pending" && <p className="text-sm text-[#475467]">{request.status === "accepted" ? "Consent received. Eligibility is checked again at approval." : "This loan cannot be approved until an eligible co-maker accepts."}</p>}
      {role === "borrower" && request.loan_status === "pending" && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-[#175cd3]">Invite a different co-maker</summary>
          <form action={replaceCoMaker.bind(null, id)} className="mt-3 grid max-w-md gap-3">
            <label className="field text-sm font-semibold">New co-maker’s registered email<input type="email" name="coMakerEmail" className="input" maxLength={254} required /></label>
            <p className="text-xs text-[#475467]">Sending a new invitation replaces the current one and resets its consent.</p>
            <button className="btn btn-secondary" type="submit">Send replacement invitation</button>
          </form>
        </details>
      )}
    </section>
  );
}
