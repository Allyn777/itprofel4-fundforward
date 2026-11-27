import { ArrowRight, UserPlus } from "lucide-react";
import Link from "next/link";
import { register } from "@/app/(auth)/actions";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div>
      <div className="mb-7"><span className="grid size-11 place-items-center rounded-xl bg-[#eff6ff] text-[#175cd3]"><UserPlus className="size-5" /></span><h1 className="mt-5 text-3xl font-bold tracking-[-0.04em]">Create borrower account</h1><p className="mt-2 text-sm text-[#667085]">Start with your basic details. You can complete verification after signing in.</p></div>
      {error ? <p role="alert" className="mb-5 rounded-lg border border-[#fecdca] bg-[#fef3f2] p-3 text-sm font-medium text-[#b42318]">{error}</p> : null}
      <form action={register} className="grid gap-4">
        <div className="field"><label htmlFor="full-name">Full name</label><input className="input" id="full-name" name="fullName" autoComplete="name" placeholder="Juan Dela Cruz" required /></div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="field"><label htmlFor="register-email">Email address</label><input className="input" id="register-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></div><div className="field"><label htmlFor="phone">Phone number</label><input className="input" id="phone" name="phone" type="tel" autoComplete="tel" placeholder="09XX XXX XXXX" required /></div></div>
        <div className="field"><label htmlFor="new-password">Password</label><input className="input" id="new-password" name="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} required /><p className="text-xs text-[#667085]">Use 8 or more characters with a mix of letters and numbers.</p></div>
        <label className="flex items-start gap-3 text-xs leading-5 text-[#475467]"><input type="checkbox" name="demoConsent" className="mt-1 size-4 accent-[#175cd3]" required />I understand this is a classroom demonstration system and does not issue real loans.</label>
        <button type="submit" className="btn btn-primary mt-1 w-full">Create account <ArrowRight className="size-4" /></button>
      </form>
      <p className="mt-6 text-center text-sm text-[#667085]">Already registered? <Link href="/login" className="font-bold text-[#175cd3]">Log in</Link></p>
    </div>
  );
}
