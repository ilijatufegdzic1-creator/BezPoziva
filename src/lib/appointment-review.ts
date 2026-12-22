import "server-only";

import { MAX_REVIEW_COMMENT, parseRating } from "@/lib/booking-rules";
import { readReviewSettings } from "@/lib/booking-rules-data";
import { reportError } from "@/lib/report-error";
import { recordAppointmentEvent } from "@/lib/salon-events-data";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { createAdminClient } from "@/lib/supabase/admin";

/** What the client sees on /termin/[token]/ocena. */
export type ReviewView = {
  salonName: string;
  serviceName: string;
  staffName: string;
  startTime: string;
  /** The rating already given for this appointment, if any. */
  rating: number | null;
  comment: string;
  /** Why no rating can be given; empty while the form is open. */
  closedReason: string;
};

const REVIEW_COLUMNS = `
  id, workspace_id, staff_id, start_time, end_time, status,
  appointment_services(sort_order, services(name)),
  first_service:services!appointments_service_id_fkey(name),
  employee:employees!appointments_staff_id_fkey(name),
  appointment_reviews(rating, comment)
`;

type Named = { name: string | null } | null;

type ReviewRow = {
  id: string;
  workspace_id: string;
  staff_id: string | null;
  start_time: string;
  end_time: string;
  status: string;
  appointment_services: Array<{ sort_order: number; services: Named }> | null;
  first_service: Named;
  employee: Named;
  // One row at most; PostgREST gives an object for the unique key, an array
  // otherwise, so both are read.
  appointment_reviews:
    | { rating: number; comment: string | null }
    | Array<{ rating: number; comment: string | null }>
    | null;
};

const INVALID_LINK = "Link nije važeći.";

const loadRow = async (token: string) => {
  const normalized = token.trim();
  if (!normalized) return null;
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("appointments")
    .select(REVIEW_COLUMNS)
    .eq("manage_token", normalized)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { supabase, row: data as unknown as ReviewRow };
};

/** Why this appointment cannot be rated now; empty when it can. */
const closedReasonFor = (row: ReviewRow, enabled: boolean) => {
  if (!enabled) return "Salon trenutno ne prima ocene.";
  if (row.status === "cancelled") return "Ovaj termin je otkazan.";
  if (row.status === "no_show") {
    return "Ovaj termin je označen kao nedolazak, pa se ne ocenjuje.";
  }
  if (row.status === "pending" || !row.staff_id) {
    return "Ovaj termin se ne ocenjuje.";
  }
  if (new Date(row.end_time).getTime() > Date.now()) {
    return "Ocenu možete dati kada termin prođe.";
  }
  return "";
};

export type ReviewLoad =
  | { ok: true; review: ReviewView; workspaceId: string }
  | { ok: false; error: string };

export const loadReviewView = async (token: string): Promise<ReviewLoad> => {
  const loaded = await loadRow(token);
  if (!loaded) return { ok: false, error: INVALID_LINK };
  const { supabase, row } = loaded;
  const [appearance, settings] = await Promise.all([
    fetchSiteAppearanceByWorkspace(row.workspace_id),
    readReviewSettings(supabase, row.workspace_id),
  ]);
  const existing = Array.isArray(row.appointment_reviews)
    ? row.appointment_reviews[0]
    : row.appointment_reviews;
  const linked = [...(row.appointment_services ?? [])]
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
    .map((item) => item.services?.name)
    .filter((name): name is string => Boolean(name));

  return {
    ok: true,
    workspaceId: row.workspace_id,
    review: {
      salonName: appearance.salonName.trim() || "Salon",
      serviceName:
        linked.length > 0 ? linked.join(" + ") : row.first_service?.name || "Usluga",
      staffName: row.employee?.name ?? "",
      startTime: row.start_time,
      rating: existing?.rating ?? null,
      comment: existing?.comment ?? "",
      // A rating already given stays readable whatever the salon does later.
      closedReason: existing ? "" : closedReasonFor(row, settings.enabled),
    },
  };
};

/**
 * Saves the client's rating for the appointment behind the token. One per
 * appointment: a second try keeps the first.
 */
export const saveReview = async (
  token: string,
  ratingInput: unknown,
  commentInput: unknown,
) => {
  const rating = parseRating(ratingInput);
  if (rating === null) {
    return { ok: false as const, error: "Izaberite ocenu od 1 do 5." };
  }
  const comment = String(commentInput ?? "").trim();
  if (comment.length > MAX_REVIEW_COMMENT) {
    return {
      ok: false as const,
      error: `Komentar može imati najviše ${MAX_REVIEW_COMMENT} znakova.`,
    };
  }
  const loaded = await loadRow(token);
  if (!loaded) return { ok: false as const, error: INVALID_LINK };
  const { supabase, row } = loaded;
  const settings = await readReviewSettings(supabase, row.workspace_id);
  const closed = closedReasonFor(row, settings.enabled);
  if (closed || !row.staff_id) {
    return { ok: false as const, error: closed || "Ovaj termin se ne ocenjuje." };
  }

  const { error } = await supabase.from("appointment_reviews").insert({
    workspace_id: row.workspace_id,
    appointment_id: row.id,
    staff_id: row.staff_id,
    rating,
    comment,
  });
  if (error && error.code !== "23505") {
    reportError("[reviews] save", error.message);
    return { ok: false as const, error: "Ocena nije sačuvana. Pokušajte ponovo." };
  }
  if (!error) {
    await recordAppointmentEvent(supabase, row.workspace_id, row.id, "review", {
      meta: { rating, comment, staffId: row.staff_id },
    });
  }
  return { ok: true as const, alreadyRated: error?.code === "23505" };
};
