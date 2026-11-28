"use client";

import { ArrowRight } from "lucide-react";
import { useFormStatus } from "react-dom";

export function RegisterSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary mt-1 w-full" disabled={pending}>
      {pending ? "Creating account…" : "Create account"}
      {pending ? null : <ArrowRight className="size-4" aria-hidden="true" />}
    </button>
  );
}
