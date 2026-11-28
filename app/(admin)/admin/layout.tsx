import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("admin");
  return <AppShell role="Administrator" name={profile.full_name}>{children}</AppShell>;
}
