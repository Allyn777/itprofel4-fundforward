import { RotateCcw } from "lucide-react";
import { reopenVerification } from "@/app/(admin)/admin/actions";

export function ReopenVerificationForm({ borrowerId }: { borrowerId: string }) {
  return (
    <section className="rounded-xl border border-[#fedf89] bg-[#fffaeb] p-4">
      <div className="flex items-start gap-3">
        <RotateCcw className="mt-0.5 size-4 shrink-0 text-[#b54708]" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-bold text-[#93370d]">Accidental approval?</h3>
          <p className="mt-1 text-xs leading-5 text-[#667085]">Reopen this verification for review. This is blocked if the borrower has a pending, active, or paid loan.</p>
        </div>
      </div>
      <form action={reopenVerification.bind(null, borrowerId)} className="mt-4 grid gap-3">
        <div className="field">
          <label htmlFor="reopen-reason">Reason for reopening</label>
          <textarea id="reopen-reason" name="reason" className="input min-h-24 resize-y" minLength={3} maxLength={500} required placeholder="Explain why this approval needs another review" />
        </div>
        <label className="flex items-start gap-2 text-sm text-[#344054]">
          <input type="checkbox" name="confirmReopen" className="mt-1" required />
          Return this borrower to pending review.
        </label>
        <button type="submit" className="btn btn-secondary w-full text-[#93370d]">
          <RotateCcw className="size-4" aria-hidden="true" /> Reopen verification
        </button>
      </form>
    </section>
  );
}
