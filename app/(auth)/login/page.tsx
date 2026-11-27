import { ArrowRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { login } from "@/app/(auth)/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div>
      <div className="mb-8"><span className="grid size-11 place-items-center rounded-xl bg-[#eff6ff] text-[#175cd3]"><LockKeyhole className="size-5" /></span><h1 className="mt-5 text-3xl font-bold tracking-[-0.04em]">Welcome back</h1><p className="mt-2 text-sm text-[#667085]">Enter your details to access your FundFlow account.</p></div>
      {error ? <p role="alert" className="mb-5 rounded-lg border border-[#fecdca] bg-[#fef3f2] p-3 text-sm font-medium text-[#b42318]">{error}</p> : null}
      <form action={login} className="grid gap-5">
        <div className="field"><label htmlFor="email">Email address</label><input className="input" id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" /></div>
        <div className="field"><div className="flex items-center justify-between"><label htmlFor="password">Password</label><button type="button" className="text-xs font-semibold text-[#175cd3]">Forgot password?</button></div><input className="input" id="password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" /></div>
        <button type="submit" className="btn btn-primary mt-1 w-full">Log in <ArrowRight className="size-4" /></button>
      </form>
      <p className="mt-7 text-center text-sm text-[#667085]">New to FundFlow? <Link href="/register" className="font-bold text-[#175cd3]">Create an account</Link></p>
    </div>
  );
}
