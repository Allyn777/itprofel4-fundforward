import { AppShell } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";
import { getAdminNotifications } from "@/lib/notifications";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile("admin");
  const notifications = await getAdminNotifications();
  return <AppShell role="Administrator" name={profile.full_name} initialNotifications={notifications}>{children}</AppShell>;
}
