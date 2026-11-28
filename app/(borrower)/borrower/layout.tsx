import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";

export default async function BorrowerLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("borrower");
  return <AppShell role="Borrower" name={profile.full_name}>{children}</AppShell>;
}
