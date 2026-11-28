"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Calculator, Info } from "lucide-react";
import { submitLoan } from "@/app/(borrower)/borrower/actions";
import { formatMoney } from "@/lib/format";
import { CO_MAKER_THRESHOLD } from "@/lib/co-makers";

function SubmitApplicationButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary mt-2 w-full" disabled={pending}>
      {pending ? "Submitting..." : "Submit application"}
    </button>
  );
}

export function LoanApplicationForm() {
  const [principal, setPrincipal] = useState(6000);
  const [term, setTerm] = useState(6);
  const [coMakerType, setCoMakerType] = useState("digital");
  const interest = Math.round(principal * 0.1 * 100) / 100;
  const total = principal + interest;
  const monthly = total / term;

  return (
    <form action={submitLoan} className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <section className="card p-5 sm:p-6">
        <h2 className="font-bold">Loan details</h2>
        <div className="mt-5 grid gap-5">
          <div className="field"><label htmlFor="amount">Requested amount</label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-[#667085]">₱</span><input id="amount" name="principal" className="input !pl-8" type="number" min="1000" max="50000" step="0.01" value={principal} onChange={(event) => setPrincipal(Number(event.target.value))} required /></div><p className="text-xs text-[#667085]">Available demo range: ₱1,000–₱50,000</p></div>
          <fieldset><legend className="text-sm font-semibold text-[#344054]">Repayment term</legend><div className="mt-2 grid grid-cols-3 gap-3">{[3, 6, 12].map((month) => <label key={month} className={`cursor-pointer rounded-lg border p-3 text-center text-sm font-bold ${term === month ? "border-[#1570ef] bg-[#eff6ff] text-[#175cd3]" : "border-[#d0d5dd]"}`}><input type="radio" name="termMonths" value={month} className="sr-only" checked={term === month} onChange={() => setTerm(month)} />{month} months</label>)}</div></fieldset>
          <div className="field"><label htmlFor="purpose">Purpose</label><textarea id="purpose" name="purpose" className="input min-h-32 resize-y" maxLength={500} placeholder="Briefly explain how you plan to use the loan" required /></div>
          {principal > CO_MAKER_THRESHOLD ? (
            <fieldset className="grid gap-3 rounded-xl border border-[#e4e7ec] p-4">
              <legend className="px-1 text-sm font-bold">Co-maker</legend>
              <label className="field text-sm">How will the co-maker show their loan history?
                <select className="input" name="coMakerType" value={coMakerType} onChange={(event) => setCoMakerType(event.target.value)}>
                  <option value="digital">FundFlow loan history</option>
                  <option value="manual">Hard-copy loan records</option>
                </select>
              </label>
              {coMakerType === "manual" ? <>
                <label className="field text-sm">Full name<input name="makerName" className="input" minLength={2} maxLength={100} required /></label>
                <label className="field text-sm">Phone number<input name="makerPhone" type="tel" className="input" maxLength={25} required /></label>
                <label className="field text-sm">Relationship to you<input name="makerRelationship" className="input" minLength={2} maxLength={100} required /></label>
                <p className="text-xs leading-5 text-[#475467]">Bring proof of a fully paid loan in good standing and signed consent for this application. Your co-maker does not need a FundFlow account. An admin checks both before approval.</p>
              </> : <>
                <label className="field text-sm">Co-maker’s registered email<input name="coMakerEmail" type="email" className="input" maxLength={254} required /></label>
                <p className="text-xs leading-5 text-[#475467]">Invite a verified borrower with an on-time, fully paid loan history. They must accept in FundFlow.</p>
              </>}
            </fieldset>
          ) : <p className="text-xs text-[#667085]">A co-maker is required for loans above ₱10,000.</p>}
          <div className="flex items-start gap-3 rounded-xl bg-[#fffaeb] p-4 text-xs leading-5 text-[#667085]"><Info className="mt-0.5 size-4 shrink-0 text-[#b54708]" />Submitting locks the financial fields while your application is under review.</div>
        </div>
      </section>
      <aside className="card h-fit overflow-hidden"><div className="bg-[#0d2342] p-5 text-white"><div className="flex items-center gap-2 text-sm font-bold"><Calculator className="size-4" />Payment estimate</div><p className="mt-5 text-sm text-[#bdcce0]">Estimated monthly due</p><p className="mt-1 text-4xl font-bold tracking-[-0.04em]">{formatMoney(monthly)}</p></div><div className="grid gap-3 p-5 text-sm"><div className="flex justify-between text-[#667085]"><span>Principal</span><strong className="text-[#344054]">{formatMoney(principal)}</strong></div><div className="flex justify-between text-[#667085]"><span>Flat interest · 10%</span><strong className="text-[#344054]">{formatMoney(interest)}</strong></div><div className="my-1 border-t border-[#e4e7ec]" /><div className="flex justify-between"><span className="font-bold">Total payable</span><strong>{formatMoney(total)}</strong></div><p className="mt-2 rounded-lg bg-[#f8fafc] p-3 text-xs leading-5 text-[#667085]">Illustrative project formula: principal × 10%. This is not a real lending offer.</p><SubmitApplicationButton /></div></aside>
    </form>
  );
}
