import { reportError } from "@/lib/report-error";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** The marks a reminder is claimed with before it is sent. */
const CLAIM_COLUMNS = [
  "reminder_sent_at",
  "staff_reminder_sent_at",
  "review_request_sent_at",
] as const;
export type ClaimColumn = (typeof CLAIM_COLUMNS)[number];

export const CLAIM_KIND = "claim";
/** Longer than any one message takes to compose and send. */
const CLAIM_LEASE_MS = 9 * 60 * 1000;

/**
 * Notes that a reminder is about to be claimed and sent; call the answer once
 * it is over, however it went. A run cut off in between leaves the note
 * behind, and freeStaleClaim then lets the reminder be sent after all.
 * Never throws.
 */
export const holdClaim = async (
  supabase: AdminClient,
  claim: {
    workspaceId: string;
    appointmentId: string;
    column: ClaimColumn;
    claimedAt: string;
  },
) => {
  const id = crypto.randomUUID();
  const { error } = await supabase.from("message_outbox").insert({
    id,
    workspace_id: claim.workspaceId,
    appointment_id: claim.appointmentId,
    kind: CLAIM_KIND,
    data: { column: claim.column, claimedAt: claim.claimedAt },
    next_try_at: new Date(Date.now() + CLAIM_LEASE_MS).toISOString(),
  });
  if (error) reportError("[outbox] hold claim", error);
  return async () => {
    if (error) return;
    const { error: endError } = await supabase
      .from("message_outbox")
      .delete()
      .eq("id", id);
    if (endError) reportError("[outbox] end claim", endError);
  };
};

/** Takes a claim back that its run never finished. */
export const freeStaleClaim = async (
  supabase: AdminClient,
  note: { appointmentId: string; data: Record<string, unknown> },
) => {
  const column = CLAIM_COLUMNS.find((name) => name === note.data.column);
  if (!column || typeof note.data.claimedAt !== "string") return;
  const { error } = await supabase
    .from("appointments")
    .update({ [column]: null })
    .eq("id", note.appointmentId)
    .eq(column, note.data.claimedAt);
  if (error) throw new Error(error.message);
};
