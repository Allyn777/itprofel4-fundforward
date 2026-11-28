import type { CoMakerRequest } from "@/lib/co-makers";
import type { createClient } from "@/lib/supabase/server";

export async function listCoMakerRequests(
  supabase: Awaited<ReturnType<typeof createClient>>,
  args?: { target_loan_id?: string; include_sent?: boolean },
) {
  const { data, error } = await supabase.rpc("list_co_maker_requests", args);
  const requests: CoMakerRequest[] = Array.isArray(data) ? data : [];
  return { requests, error };
}
