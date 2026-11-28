import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type UserRole = "admin" | "borrower";

export type CurrentProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  date_of_birth: string | null;
  occupation: string | null;
  role: UserRole;
  verification_status: "unsubmitted" | "pending" | "verified" | "rejected";
  verification_rejection_reason: string | null;
};

const loadProfile = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login?error=Please+log+in+to+continue");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, phone, address, date_of_birth, occupation, role, verification_status, verification_rejection_reason")
    .eq("id", user.id)
    .maybeSingle<CurrentProfile>();

  if (profileError) {
    throw new Error("Unable to load the signed-in account profile", { cause: profileError });
  }

  if (!profile) {
    await supabase.auth.signOut();
    redirect("/login?error=Your+account+profile+is+not+configured");
  }

  return profile;
});

export async function requireProfile(expectedRole?: UserRole) {
  const profile = await loadProfile();
  if (expectedRole && profile.role !== expectedRole) {
    redirect(profile.role === "admin" ? "/admin/dashboard" : "/borrower/dashboard");
  }

  return profile;
}
