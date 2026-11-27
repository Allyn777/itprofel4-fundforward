"use server";

import { redirect } from "next/navigation";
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

  const supabase = await createClient();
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

  if (error) authError("/register", "Unable to create the account with those details");
  if (!data.session) authError("/login", "Account created. Check your email configuration before logging in");

  redirect("/borrower/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
