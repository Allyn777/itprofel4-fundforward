import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";
import { getBorrowerNotifications } from "@/lib/notifications";

export default async function BorrowerLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("borrower");
  const notifications = await getBorrowerNotifications(profile);
  return <AppShell role="Borrower" name={profile.full_name} initialNotifications={notifications}>{children}</AppShell>;
}
