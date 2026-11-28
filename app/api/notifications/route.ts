import { NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { getAdminNotifications, getBorrowerNotifications } from "@/lib/notifications";

export async function GET() {
  const profile = await requireProfile();
  const notifications = profile.role === "admin"
    ? await getAdminNotifications()
    : await getBorrowerNotifications(profile);

  return NextResponse.json(notifications, { headers: { "Cache-Control": "private, no-store" } });
}
