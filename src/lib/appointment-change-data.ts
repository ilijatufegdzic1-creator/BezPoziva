import "server-only";

import { changeAnswerDeadline } from "@/lib/appointment-change";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** The request that waits for an answer about one appointment. */
export type OpenChange = {
  id: string;
  startTime: string;
  endTime: string;
  /** Until when the salon can answer; may be behind us. */
  answerBy: string;
};

export const readOpenChange = async (
  supabase: AdminClient,
  appointmentId: string,
): Promise<OpenChange | null> => {
  const { data, error } = await supabase
    .from("appointments")
    .select("id, start_time, end_time, change_expires_at")
    .eq("change_of", appointmentId)
    .eq("status", "pending")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: data.id as string,
    startTime: data.start_time as string,
    endTime: data.end_time as string,
    answerBy:
      (data.change_expires_at as string | null) ?? (data.start_time as string),
  };
};

export type ChangeRequestOutcome =
  /** The salon confirms at once: the appointment is at its new time. */
  | { outcome: "moved" }
  | { outcome: "waiting"; changeId: string; answerBy: string }
  | { outcome: "already_waiting" | "not_confirmed" | "slot_taken" };

/** Asks for another time; the check and the write are one step in the database. */
export const requestAppointmentChange = async (
  supabase: AdminClient,
  input: {
    id: string;
    workspaceId: string;
    currentStart: Date;
    start: Date;
    end: Date;
    candidateIds: string[];
  },
): Promise<ChangeRequestOutcome> => {
  const answerBy = changeAnswerDeadline(
    input.currentStart,
    input.start,
  ).toISOString();
  const { data, error } = await supabase.rpc("request_appointment_change", {
    p_id: input.id,
    p_workspace_id: input.workspaceId,
    p_start: input.start.toISOString(),
    p_end: input.end.toISOString(),
    p_candidate_ids: input.candidateIds,
    p_expires_at: answerBy,
  });
  if (error) {
    if (error.code === "P0001" || error.code === "23505") {
      return { outcome: "slot_taken" };
    }
    throw new Error(error.message);
  }
  const result = (data ?? {}) as { outcome?: string; change_id?: string };
  if (result.outcome === "waiting" && result.change_id) {
    return { outcome: "waiting", changeId: result.change_id, answerBy };
  }
  if (result.outcome === "moved") return { outcome: "moved" };
  if (result.outcome === "already_waiting") return { outcome: "already_waiting" };
  return { outcome: "not_confirmed" };
};

/**
 * Takes away a request that waits and gives back what it asked; null when it
 * no longer waits, so two answers at once cannot both land.
 */
export const removeWaitingChange = async (
  supabase: AdminClient,
  workspaceId: string,
  changeId: string,
) => {
  const { data, error } = await supabase
    .from("appointments")
    .delete()
    .eq("id", changeId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .not("change_of", "is", null)
    .select("change_of, start_time");
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return row
    ? {
        appointmentId: row.change_of as string,
        requestedStart: row.start_time as string,
      }
    : null;
};
