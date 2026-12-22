import { combinedServiceName } from "@/lib/booking";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** Services of one appointment in booking order; the main one if none are linked. */
export const linkedServiceIds = async (
  supabase: AdminClient,
  appointmentId: string,
  fallbackId: string,
) => {
  const { data, error } = await supabase
    .from("appointment_services")
    .select("service_id, sort_order")
    .eq("appointment_id", appointmentId)
    .order("sort_order");
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((item) => item.service_id as string);
  return ids.length > 0 ? ids : [fallbackId];
};

/** The services' names as one label, the way emails show them. */
export const serviceNamesByIds = async (
  supabase: AdminClient,
  serviceIds: string[],
) => {
  if (serviceIds.length === 0) return "Usluga";
  const { data, error } = await supabase
    .from("services")
    .select("id, name")
    .in("id", serviceIds);
  if (error) throw new Error(error.message);
  const names = serviceIds
    .map((id) => (data ?? []).find((item) => item.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  return combinedServiceName(
    names.map((name, index) => ({
      id: serviceIds[index] ?? String(index),
      name,
      duration: 0,
      price: "",
      sortOrder: index,
      category: "",
      details: "",
    })),
  );
};
/** An employee's name for a message; undefined while nobody is assigned. */
export const employeeName = async (
  supabase: AdminClient,
  staffId: string | null,
) => {
  if (!staffId) return undefined;
  const { data, error } = await supabase
    .from("employees")
    .select("name")
    .eq("id", staffId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.name as string | undefined) ?? undefined;
};
