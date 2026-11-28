"use server";

import { redirect } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.email().trim(),
  password: z.string().min(8),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.email().trim(),
  phone: z.string().trim().min(7).max(20),
  password: z.string().min(8).max(72),
  demoConsent: z.literal("on"),
});

function authError(path: "/login" | "/register", message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function login(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) authError("/login", "Enter a valid email and password");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error || !data.user) authError("/login", "Invalid email or password");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single<{ role: "admin" | "borrower" }>();

  if (!profile) {
    await supabase.auth.signOut();
    authError("/login", "Your account profile is not configured");
  }

  redirect(profile.role === "admin" ? "/admin/dashboard" : "/borrower/dashboard");
}

export async function register(formData: FormData) {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    demoConsent: formData.get("demoConsent"),
  });

  if (!parsed.success) authError("/register", "Complete every field with valid information");

  // Signup can return a session, but it must not sign the borrower into FundFlow.
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
      },
    },
  });

  if (error) {
    const duplicate = error.code === "user_already_exists" || error.code === "email_exists";
    authError(
      "/register",
      duplicate
        ? "An account with this email already exists. Please log in."
        : "Unable to create the account with those details",
    );
  }

  if (data.user?.identities?.length === 0) {
    authError("/register", "An account with this email already exists. Please log in.");
  }
  if (!data.user) authError("/register", "Unable to create the account with those details");
  redirect("/login?success=Account+created+successfully.+Please+log+in.");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
