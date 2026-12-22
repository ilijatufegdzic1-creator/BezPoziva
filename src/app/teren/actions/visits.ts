"use server";

import {
  formatClosedDateLabel,
  formatTime,
  toDateKey,
} from "@/lib/booking";
import {
  clearFieldRoleCookie,
  getFieldRole,
  requireFieldRole,
  setFieldRoleCookie,
  type FieldRole,
} from "@/lib/field-session";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import { ADD_FAILED, refused } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";

export type FieldWorker = {
  id: string;
  name: string;
};

export type FieldVisit = {
  id: string;
  workerId: string;
  workerName: string;
  salonName: string;
  locationLabel: string;
  lat: number | null;
  lng: number | null;
  rating: number;
  purchased: boolean;
  plan: "monthly" | "yearly" | null;
  createdAt: string;
  whenLabel: string;
};

export type FieldLoginResult =
  | { ok: true; role: FieldRole }
  | { ok: false; error: string };

const visitColumns =
  "id, worker_id, salon_name, location_label, lat, lng, rating, purchased, plan, created_at";

const whenLabel = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatClosedDateLabel(toDateKey(date))} ${formatTime(date)}`;
};

const mapVisit = (
  row: {
    id: string;
    worker_id: string;
    salon_name: string;
    location_label: string;
    lat: number | null;
    lng: number | null;
    rating: number;
    purchased: boolean;
    plan: string | null;
    created_at: string;
  },
  workerName: string,
): FieldVisit => ({
  id: row.id,
  workerId: row.worker_id,
  workerName,
  salonName: row.salon_name,
  locationLabel: row.location_label,
  lat: row.lat,
  lng: row.lng,
  rating: Number(row.rating),
  purchased: Boolean(row.purchased),
  plan:
    row.plan === "monthly" || row.plan === "yearly" ? row.plan : null,
  createdAt: row.created_at,
  whenLabel: whenLabel(row.created_at),
});

export const loginField = async (password: string): Promise<FieldLoginResult> => {
  if (!(await consumeRateLimit("field-login", 10, 15 * 60))) {
    return { ok: false, error: RATE_LIMITED_MESSAGE };
  }
  // No built-in passwords: an unset variable means that role cannot log in.
  const fieldPassword = process.env.FIELD_PASSWORD?.trim() ?? "";
  const ownerPassword = process.env.OWNER_PASSWORD?.trim() ?? "";
  const entered = password.trim();
  const role: FieldRole | null =
    fieldPassword && safeEqual(entered, fieldPassword)
      ? "worker"
      : ownerPassword && safeEqual(entered, ownerPassword)
        ? "owner"
        : null;
  if (!role) {
    return { ok: false, error: "Pogrešna šifra." };
  }
  try {
    await setFieldRoleCookie(role);
  } catch (error) {
    reportError("[loginField]", error);
    return { ok: false, error: "Prijava trenutno nije moguća." };
  }
  return { ok: true, role };
};

export const logoutField = async () => {
  await clearFieldRoleCookie();
};

export const listFieldWorkers = async (): Promise<FieldWorker[]> => {
  await requireFieldRole("worker");
  const { data, error } = await createAdminClient()
    .from("field_workers")
    .select("id, name, sort_order, active")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((item) => item.active !== false)
    .map((item) => ({
      id: item.id as string,
      name: item.name as string,
    }));
};

const loadWorkersById = async () => {
  const { data, error } = await createAdminClient()
    .from("field_workers")
    .select("id, name");
  if (error) throw new Error(error.message);
  return new Map(
    (data ?? []).map((item) => [item.id as string, item.name as string]),
  );
};

const listVisits = async (workerId?: string) => {
  let query = createAdminClient()
    .from("field_visits")
    .select(visitColumns)
    .order("created_at", { ascending: false });
  if (workerId) query = query.eq("worker_id", workerId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const names = await loadWorkersById();
  return ((data ?? []) as Parameters<typeof mapVisit>[0][]).map((row) =>
    mapVisit(row, names.get(row.worker_id) ?? "Radnik"),
  );
};

export const getFieldWorkerPage = async (workerId: string) => {
  await requireFieldRole("worker");
  const { data, error } = await createAdminClient()
    .from("field_workers")
    .select("id, name")
    .eq("id", workerId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const visits = await listVisits(workerId);
  return {
    worker: { id: data.id as string, name: data.name as string },
    visits,
  };
};

export const getFieldOwnerLists = async () => {
  await requireFieldRole("owner");
  const [visits, accounts] = await Promise.all([
    listVisits(),
    createAdminClient()
      .from("salon_accounts")
      .select("workspace_id, source_visit_id")
      .not("source_visit_id", "is", null),
  ]);
  if (accounts.error) throw new Error(accounts.error.message);
  /** Visit id -> the salon that was made from it. */
  const salonByVisit: Record<string, string> = {};
  for (const row of accounts.data ?? []) {
    salonByVisit[row.source_visit_id as string] = row.workspace_id as string;
  }
  return {
    purchased: visits.filter((item) => item.purchased),
    cards: visits.filter((item) => !item.purchased),
    salonByVisit,
  };
};

export const reverseFieldLocation = async (lat: number, lng: number) => {
  const role = await getFieldRole();
  if (role !== "worker") return "";
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    url.searchParams.set("format", "jsonv2");
    const response = await fetch(url, {
      headers: {
        "User-Agent": "BezPozivaTeren/1.0",
        "Accept-Language": "sr",
      },
      cache: "no-store",
    });
    if (!response.ok) return "";
    const payload = (await response.json()) as { display_name?: string };
    return payload.display_name?.trim() ?? "";
  } catch {
    return "";
  }
};

const geocodeLabel = async (query: string) => {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("countrycodes", "rs");
    url.searchParams.set("limit", "1");
    const response = await fetch(url, {
      headers: {
        "User-Agent": "BezPozivaTeren/1.0",
        "Accept-Language": "sr",
      },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as Array<{
      lat?: string;
      lon?: string;
    }>;
    const first = payload[0];
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
};

export const addFieldVisit = async (input: {
  workerId: string;
  salonName: string;
  locationLabel: string;
  lat: number | null;
  lng: number | null;
  rating: number;
  purchased: boolean;
  plan: "monthly" | "yearly" | null;
}) => {
  try {
    await requireFieldRole("worker");
  } catch {
    return { ok: false as const, error: "Sesija je istekla." };
  }
  const salonName = input.salonName.trim();
  const locationLabel = input.locationLabel.trim();
  const rating = input.rating;
  if (!salonName || !locationLabel) {
    return { ok: false as const, error: "Unesite ime salona i lokaciju." };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false as const, error: "Izaberite ocenu od 1 do 5." };
  }
  const purchased = rating === 5 && input.purchased;
  const plan = purchased ? input.plan : null;
  if (purchased && plan !== "monthly" && plan !== "yearly") {
    return { ok: false as const, error: "Izaberite mesečno ili godišnje." };
  }

  let lat = input.lat;
  let lng = input.lng;
  if (lat == null || lng == null) {
    const found = await geocodeLabel(locationLabel);
    lat = found?.lat ?? null;
    lng = found?.lng ?? null;
  }

  const { error } = await createAdminClient().from("field_visits").insert({
    worker_id: input.workerId,
    salon_name: salonName,
    location_label: locationLabel,
    lat,
    lng,
    rating,
    purchased,
    plan,
  });
  if (error) return refused("[visits] addFieldVisit", error, ADD_FAILED);
  return { ok: true as const };
};
