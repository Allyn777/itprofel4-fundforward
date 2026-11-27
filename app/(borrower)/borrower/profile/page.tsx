import { FlashMessage } from "@/components/flash-message";
import { PageHeading } from "@/components/page-heading";
import { updateProfile } from "@/app/(borrower)/borrower/actions";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const [profile, messages, supabase] = await Promise.all([requireProfile("borrower"), searchParams, createClient()]);
  const { data: { user } } = await supabase.auth.getUser();
  const initials = profile.full_name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const editable = ["unsubmitted", "rejected"].includes(profile.verification_status);
  return <><PageHeading eyebrow="Account" title="Profile settings" description="Identity details are locked while verification is pending or approved." /><FlashMessage {...messages} /><form action={updateProfile} className="card max-w-3xl p-5 sm:p-6"><div className="flex items-center gap-4 border-b border-[#e4e7ec] pb-6"><span className="grid size-16 place-items-center rounded-full bg-[#dbeafe] text-xl font-bold text-[#175cd3]">{initials}</span><div><h2 className="font-bold">{profile.full_name}</h2><p className="text-sm text-[#667085]">Borrower account</p></div></div>{!editable ? <p className="mt-6 rounded-lg bg-[#fffaeb] p-3 text-sm text-[#b54708]">Profile identity fields are locked to protect the approved verification record.</p> : null}<fieldset disabled={!editable} className="mt-6 grid gap-4 disabled:opacity-70 sm:grid-cols-2"><div className="field sm:col-span-2"><label htmlFor="profile-name">Full name</label><input id="profile-name" name="fullName" className="input" defaultValue={profile.full_name} required /></div><div className="field"><label htmlFor="profile-email">Email</label><input id="profile-email" className="input bg-[#f2f4f7]" defaultValue={user?.email || ""} disabled /></div><div className="field"><label htmlFor="profile-phone">Contact number</label><input id="profile-phone" name="phone" className="input" defaultValue={profile.phone || ""} required /></div></fieldset>{editable ? <div className="mt-6 flex justify-end"><button type="submit" className="btn btn-primary">Save changes</button></div> : null}</form></>;
}
