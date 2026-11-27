import { ArrowRight, BadgeCheck, Banknote, CheckCircle2, ClipboardCheck, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";

const steps = [
  { number: "01", title: "Create your profile", copy: "Register and complete your borrower information securely." },
  { number: "02", title: "Submit for review", copy: "Upload the required demo documents for manual admin review." },
  { number: "03", title: "Apply and track", copy: "Request a loan and follow every update from one dashboard." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-[#e4e7ec] bg-white">
        <div className="page-container flex h-18 items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2" aria-label="Public navigation">
            <Link href="/login" className="btn btn-ghost">Log in</Link>
            <Link href="/register" className="btn btn-primary hidden sm:inline-flex">Create account</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-[#f8fafc] py-16 sm:py-24 lg:py-28">
          <div className="absolute -right-24 -top-32 size-[420px] rounded-full bg-[#dbeafe]/70 blur-3xl" aria-hidden="true" />
          <div className="page-container relative grid items-center gap-12 lg:grid-cols-[1.08fr_.92fr]">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#bfdbfe] bg-white px-3 py-1.5 text-xs font-bold text-[#175cd3]">
                <ShieldCheck className="size-4" /> Clear, secure, and easy to follow
              </span>
              <h1 className="mt-6 text-[clamp(2.5rem,7vw,4.75rem)] font-bold leading-[1.02] tracking-[-0.055em] text-[#101828]">
                Loans made <span className="text-[#175cd3]">clearer.</span>
              </h1>
              <p className="mt-6 max-w-xl text-[clamp(1rem,2vw,1.2rem)] leading-8 text-[#475467]">
                Apply, follow your verification, and understand every repayment from one straightforward workspace.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className="btn btn-primary px-5">Start an application <ArrowRight className="size-4" /></Link>
                <Link href="/login" className="btn btn-secondary px-5">I already have an account</Link>
              </div>
              <p className="mt-5 flex items-center gap-2 text-xs text-[#667085]"><CheckCircle2 className="size-4 text-[#067647]" /> Educational demo only. No real funds are processed.</p>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:ml-auto">
              <div className="card relative overflow-hidden p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-[#e4e7ec] pb-5">
                  <div><p className="text-xs font-semibold text-[#667085]">APPLICATION OVERVIEW</p><p className="mt-1 font-bold text-[#101828]">Emergency loan</p></div>
                  <span className="rounded-full bg-[#fffaeb] px-2.5 py-1 text-xs font-bold text-[#b54708]">Under review</span>
                </div>
                <div className="py-6">
                  <p className="text-sm text-[#667085]">Requested amount</p>
                  <p className="mt-1 text-4xl font-bold tracking-[-0.04em] text-[#101828]">₱6,000.00</p>
                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#f8fafc] p-4"><p className="text-xs text-[#667085]">Term</p><p className="mt-1 font-bold">6 months</p></div>
                    <div className="rounded-xl bg-[#f8fafc] p-4"><p className="text-xs text-[#667085]">Est. monthly</p><p className="mt-1 font-bold">₱1,100</p></div>
                  </div>
                </div>
                <div className="rounded-xl bg-[#eff6ff] p-4">
                  <div className="flex items-start gap-3"><BadgeCheck className="mt-0.5 size-5 shrink-0 text-[#175cd3]" /><div><p className="text-sm font-bold text-[#15345d]">Transparent flat interest</p><p className="mt-1 text-xs leading-5 text-[#475467]">A fixed 10% illustrative project rate, shown before you apply.</p></div></div>
                </div>
              </div>
              <div className="absolute -bottom-5 -left-5 hidden items-center gap-3 rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-lg sm:flex">
                <span className="grid size-10 place-items-center rounded-lg bg-[#ecfdf3] text-[#067647]"><ClipboardCheck className="size-5" /></span>
                <div><p className="text-xs text-[#667085]">Status updated</p><p className="text-sm font-bold">Profile verified</p></div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="page-container">
            <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#175cd3]">How it works</p><h2 className="mt-3 text-[clamp(1.75rem,4vw,2.5rem)] font-bold tracking-[-0.04em]">A simple path from profile to repayment</h2></div>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {steps.map((step) => <article key={step.number} className="rounded-2xl border border-[#e4e7ec] p-6"><span className="text-sm font-bold text-[#175cd3]">{step.number}</span><h3 className="mt-5 text-lg font-bold">{step.title}</h3><p className="mt-2 text-sm leading-6 text-[#667085]">{step.copy}</p></article>)}
            </div>
            <div className="mt-12 grid gap-4 rounded-2xl bg-[#0d2342] p-6 text-white sm:grid-cols-3 sm:p-8">
              {[{ icon: FileText, label: "Manual document review" }, { icon: Banknote, label: "Clear payment schedule" }, { icon: ShieldCheck, label: "Role-protected access" }].map(({ icon: Icon, label }) => <div key={label} className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-white/10"><Icon className="size-5" /></span><p className="text-sm font-semibold">{label}</p></div>)}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-[#e4e7ec] py-8"><div className="page-container flex flex-col gap-3 text-sm text-[#667085] sm:flex-row sm:items-center sm:justify-between"><Logo /><p>© 2026 FundFlow. Classroom demonstration system.</p></div></footer>
    </div>
  );
}
