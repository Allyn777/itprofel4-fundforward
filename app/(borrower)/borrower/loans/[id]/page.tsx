import { CalendarDays, CircleCheck, ReceiptText } from "lucide-react";
import { notFound } from "next/navigation";
import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { StatusPill } from "@/components/status-pill";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatMoney, labelStatus, statusTone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Loan = { id: string; principal: string; interest_amount: string; total_payable: string; term_months: number; purpose: string; status: string; rejection_reason: string | null; created_at: string; approved_at: string | null };
type Installment = { id: string; installment_number: number; due_date: string; amount_due: string };
type Payment = { id: string; amount: string; payment_date: string; reference_note: string | null };
type Allocation = { installment_id: string; amount: string };

export default async function LoanDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  await requireProfile("borrower");
  const [{ id }, messages, supabase] = await Promise.all([params, searchParams, createClient()]);
  const { data: loan, error: loanError } = await supabase.from("loans").select("id, principal, interest_amount, total_payable, term_months, purpose, status, rejection_reason, created_at, approved_at").eq("id", id).maybeSingle<Loan>();
  if (loanError) throw new Error("Unable to load the loan", { cause: loanError });
  if (!loan) notFound();
  const [installmentResult, paymentResult] = await Promise.all([
    supabase.from("installments").select("id, installment_number, due_date, amount_due").eq("loan_id", id).order("installment_number").returns<Installment[]>(),
    supabase.from("payments").select("id, amount, payment_date, reference_note").eq("loan_id", id).order("payment_date", { ascending: false }).returns<Payment[]>(),
  ]);
  if (installmentResult.error) throw new Error("Unable to load the installment schedule", { cause: installmentResult.error });
  if (paymentResult.error) throw new Error("Unable to load loan payments", { cause: paymentResult.error });
  const installments = installmentResult.data || [];
  const payments = paymentResult.data || [];
  let allocations: Allocation[] = [];
  if (installments.length) {
    const allocationResult = await supabase
      .from("payment_allocations")
      .select("installment_id, amount")
      .in("installment_id", installments.map((installment) => installment.id))
      .returns<Allocation[]>();
    if (allocationResult.error) throw new Error("Unable to load payment allocations", { cause: allocationResult.error });
    allocations = allocationResult.data || [];
  }
  const paid = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const paidByInstallment = new Map<string, number>();
  allocations.forEach((allocation) => paidByInstallment.set(allocation.installment_id, (paidByInstallment.get(allocation.installment_id) || 0) + Number(allocation.amount)));

  return <><PageHeading eyebrow="Loan details" title={`${formatMoney(loan.principal)} personal loan`} description={`Applied ${formatDate(loan.created_at)} · ${loan.term_months}-month term`} action={<StatusPill label={labelStatus(loan.status)} tone={statusTone(loan.status)} />} /><FlashMessage {...messages} />{loan.rejection_reason ? <p className="mb-6 rounded-lg border border-[#fecdca] bg-[#fef3f2] p-4 text-sm text-[#b42318]"><strong>Rejection reason:</strong> {loan.rejection_reason}</p> : null}<section className="grid gap-4 sm:grid-cols-3"><div className="card p-5"><p className="text-xs text-[#667085]">Total payable</p><p className="mt-1 text-2xl font-bold">{formatMoney(loan.total_payable)}</p></div><div className="card p-5"><p className="text-xs text-[#667085]">Total paid</p><p className="mt-1 text-2xl font-bold text-[#067647]">{formatMoney(paid)}</p></div><div className="card p-5"><p className="text-xs text-[#667085]">Outstanding</p><p className="mt-1 text-2xl font-bold text-[#175cd3]">{formatMoney(Number(loan.total_payable) - paid)}</p></div></section><section className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]"><article className="card overflow-hidden"><div className="border-b border-[#e4e7ec] p-5 sm:px-6"><h2 className="font-bold">Installment schedule</h2></div>{installments.length ? <div className="divide-y divide-[#e4e7ec]">{installments.map((installment) => { const installmentPaid = paidByInstallment.get(installment.id) || 0; const isPaid = installmentPaid >= Number(installment.amount_due); return <div key={installment.id} className="flex flex-wrap items-center gap-4 p-4 sm:px-6"><span className={`grid size-9 place-items-center rounded-full ${isPaid ? "bg-[#ecfdf3] text-[#067647]" : "bg-[#f2f4f7] text-[#667085]"}`}>{isPaid ? <CircleCheck className="size-4" /> : installment.installment_number}</span><div className="min-w-40 flex-1"><p className="text-sm font-bold">Installment {installment.installment_number}</p><p className="text-xs text-[#667085]">Due {formatDate(installment.due_date)}</p></div><div className="text-right"><p className="text-sm font-bold">{formatMoney(installment.amount_due)}</p><p className="text-xs text-[#667085]">Paid {formatMoney(installmentPaid)}</p></div><StatusPill label={isPaid ? "Paid" : installmentPaid > 0 ? "Partial" : "Upcoming"} tone={isPaid ? "success" : installmentPaid > 0 ? "warning" : "neutral"} /></div>; })}</div> : <p className="p-8 text-center text-sm text-[#667085]">The schedule appears after approval.</p>}</article><aside className="card h-fit p-5 sm:p-6"><div className="flex items-center gap-2"><ReceiptText className="size-5 text-[#175cd3]" /><h2 className="font-bold">Payment history</h2></div>{payments.length ? <div className="mt-5 grid gap-3">{payments.map((payment) => <div key={payment.id} className="rounded-xl border border-[#e4e7ec] p-4"><div className="flex justify-between gap-3"><div><p className="text-sm font-bold">{formatMoney(payment.amount)}</p><p className="mt-1 text-xs text-[#667085]">{payment.reference_note || "No reference"}</p></div><StatusPill label="Recorded" tone="success" /></div><p className="mt-4 flex items-center gap-2 text-xs text-[#667085]"><CalendarDays className="size-3.5" />{formatDate(payment.payment_date)}</p></div>)}</div> : <p className="mt-5 text-sm text-[#667085]">No payments recorded.</p>}</aside></section></>;
}
