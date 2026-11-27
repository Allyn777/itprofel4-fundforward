"use client";

import { CircleAlert, RotateCcw } from "lucide-react";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="card mx-auto max-w-xl p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#fef3f2] text-[#b42318]">
        <CircleAlert className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-xl font-bold text-[#101828]">We could not load this page</h1>
      <p className="mt-2 text-sm leading-6 text-[#667085]">No administrative action was taken. Check your connection and try again.</p>
      <button type="button" onClick={reset} className="btn btn-secondary mt-6">
        <RotateCcw className="size-4" aria-hidden="true" /> Try again
      </button>
    </section>
  );
}
