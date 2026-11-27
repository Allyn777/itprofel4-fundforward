import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[.9fr_1.1fr]">
      <section className="flex min-h-screen flex-col bg-white px-5 py-6 sm:px-10 lg:px-14">
        <Logo />
        <div className="my-auto w-full max-w-md self-center py-12">{children}</div>
        <p className="text-center text-xs text-[#667085]">FundFlow is an educational demonstration and does not process real money.</p>
      </section>
      <aside className="relative hidden overflow-hidden bg-[#0d2342] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-28 -top-28 size-[420px] rounded-full border-[80px] border-white/[0.025]" />
        <div className="relative ml-auto flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold"><ShieldCheck className="size-4 text-[#7dd3fc]" /> Secure borrower access</div>
        <div className="relative max-w-xl pb-12">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#93c5fd]">Clarity at every step</p>
          <blockquote className="mt-5 text-[clamp(2rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.05em]">Know where your application stands and what comes next.</blockquote>
          <div className="mt-8 h-1 w-16 rounded-full bg-[#3b82f6]" />
        </div>
        <Link href="/" className="relative text-sm font-semibold text-[#bdcce0] hover:text-white">← Back to home</Link>
      </aside>
    </main>
  );
}
