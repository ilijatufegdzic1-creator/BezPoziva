"use server";

import {
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import {
  assertKnownCategory,
  categoryNameError,
  getServiceCategories,
  getServices,
  readSiteAppearance,
} from "@/lib/admin/catalog";
import { ADD_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";

/**
 * Everything the Usluge page shows. Actions that change the list of types
 * return it with their result, read from the workspace they just wrote to,
 * so the page does not have to ask again.
 */
const readServicesAdmin = async (workspaceId: string) => {
  const [all, categories, appearance] = await Promise.all([
    getServices(workspaceId, { withArchived: true }),
    getServiceCategories(workspaceId),
    readSiteAppearance(workspaceId),
  ]);
  return {
    services: all.filter((item) => !item.archived),
    /** No longer offered; the owner can bring them back. */
    archivedServices: all.filter((item) => item.archived),
    categories,
    allowMultiService: appearance.allowMultiService,
    // Services whose price clients now see lowered by the running promotion.
    promoServiceIds: appearance.promoActive
      ? appearance.promoDeals.map((deal) => deal.serviceId)
      : [],
  };
};

export const getServicesAdmin = async () =>
  readServicesAdmin((await adminScope()).workspaceId);

export const createService = async (input: {
  name: string;
  duration: number;
  price: string;
  category?: string;
  details?: string;
}) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const name = input.name.trim();
  const price = input.price.trim();
  const category = (input.category ?? "").trim();
  const details = (input.details ?? "").trim();
  if (!name) return { ok: false as const, error: "Unesite ime usluge." };
  if (!Number.isInteger(input.duration) || input.duration <= 0) {
    return { ok: false as const, error: "Trajanje mora biti pozitivan broj minuta." };
  }
  if (!price) return { ok: false as const, error: "Unesite cenu." };
  const known = await assertKnownCategory(supabase, workspaceId, category);
  if (!known.ok) return known;

  const { data: last, error: lastError } = await supabase
    .from("services")
    .select("sort_order")
    .eq("workspace_id", workspaceId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lastError) return refused("[services] createService", lastError, ADD_FAILED);

  const { data, error } = await supabase
    .from("services")
    .insert({
      name,
      duration: input.duration,
      price,
      category,
      details,
      sort_order: (last?.sort_order ?? 0) + 1,
      workspace_id: workspaceId,
    })
    .select("id, sort_order")
    .single();

  if (error || !data) {
    return refused("[services] createService", error, ADD_FAILED);
  }

  const { data: employees, error: employeesError } = await supabase
    .from("employees")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (employeesError) return refused("[services] createService", employeesError, ADD_FAILED);

  if ((employees ?? []).length > 0) {
    const { error: linkError } = await supabase.from("employee_services").insert(
      (employees ?? []).map((item) => ({
        employee_id: item.id,
        service_id: data.id,
      })),
    );
    if (linkError) return refused("[services] createService", linkError, ADD_FAILED);
  }

  return {
    ok: true as const,
    id: data.id as string,
    sortOrder: Number(data.sort_order),
  };
};

export const updateService = async (input: {
  id: string;
  name: string;
  duration: number;
  price: string;
  category?: string;
  details?: string;
}) => {
  const { supabase, workspaceId, remapService } = await adminWriteScope();
  const serviceId = remapService(input.id);
  const name = input.name.trim();
  const price = input.price.trim();
  const category = (input.category ?? "").trim();
  const details = (input.details ?? "").trim();
  if (!name) return { ok: false as const, error: "Unesite ime usluge." };
  if (!Number.isInteger(input.duration) || input.duration <= 0) {
    return { ok: false as const, error: "Trajanje mora biti pozitivan broj minuta." };
  }
  if (!price) return { ok: false as const, error: "Unesite cenu." };
  const { data: current, error: currentError } = await supabase
    .from("services")
    .select("category")
    .eq("id", serviceId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (currentError) return refused("[services] updateService", currentError);
  if (!current) return { ok: false as const, error: "Usluga nije pronađena." };
  const known = await assertKnownCategory(
    supabase,
    workspaceId,
    category,
    (current.category as string | null) ?? "",
  );
  if (!known.ok) return known;

  const { error } = await supabase
    .from("services")
    .update({ name, duration: input.duration, price, category, details })
    .eq("id", serviceId)
    .eq("workspace_id", workspaceId);

  if (error) return refused("[services] updateService", error);
  return { ok: true as const };
};

/** Several prices in one go: the price list after a rise. */
export const updateServicePrices = async (
  items: Array<{ id: string; price: string }>,
) => {
  const { supabase, workspaceId, remapService } = await adminWriteScope();
  const prices = items.map((item) => ({
    id: remapService(item.id),
    price: item.price.trim(),
  }));
  if (prices.some((item) => !item.price)) {
    return { ok: false as const, error: "Unesite cenu." };
  }
  const results = await Promise.all(
    prices.map((item) =>
      supabase
        .from("services")
        .update({ price: item.price })
        .eq("id", item.id)
        .eq("workspace_id", workspaceId),
    ),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) return refused("[services] updateServicePrices", failed.error);
  return { ok: true as const };
};

/** The order clients see: services as listed, and types as listed. */
export const reorderServiceList = async (input: {
  serviceIds: string[];
  categoryIds: string[];
}) => {
  const { supabase, workspaceId, remapService, remapCategory } =
    await adminWriteScope();
  const results = await Promise.all([
    ...input.serviceIds.map((id, index) =>
      supabase
        .from("services")
        .update({ sort_order: index + 1 })
        .eq("id", remapService(id))
        .eq("workspace_id", workspaceId),
    ),
    ...input.categoryIds.map((id, index) =>
      supabase
        .from("service_categories")
        .update({ sort_order: index + 1 })
        .eq("id", remapCategory(id))
        .eq("workspace_id", workspaceId),
    ),
  ]);
  const failed = results.find((result) => result.error);
  if (failed?.error) return refused("[services] reorderServiceList", failed.error);
  return { ok: true as const };
};

/**
 * Takes a service off the list without deleting it: the appointments it is
 * written into keep its name and price.
 */
export const archiveService = async (id: string) => {
  const { supabase, workspaceId, remapService } = await adminWriteScope();
  const { data: outcome, error } = await supabase.rpc("archive_service", {
    p_workspace_id: workspaceId,
    p_service_id: remapService(id),
  });
  if (error) return refused("[services] archiveService", error);
  if (outcome === "last") {
    return { ok: false as const, error: "Mora ostati bar jedna usluga." };
  }
  if (outcome !== "archived") {
    return { ok: false as const, error: "Usluga nije pronađena." };
  }
  return { ok: true as const, data: await readServicesAdmin(workspaceId) };
};

/** Offers an archived service again, as it was. */
export const restoreService = async (id: string) => {
  const { supabase, workspaceId, remapService } = await adminWriteScope();
  const { data, error } = await supabase
    .from("services")
    .update({ archived_at: null })
    .eq("id", remapService(id))
    .eq("workspace_id", workspaceId)
    .select("id")
    .maybeSingle();
  if (error) return refused("[services] restoreService", error);
  if (!data) return { ok: false as const, error: "Usluga nije pronađena." };
  return { ok: true as const, data: await readServicesAdmin(workspaceId) };
};

export const createServiceCategory = async (name: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Unesite ime tipa." };

  const { data: last, error: lastError } = await supabase
    .from("service_categories")
    .select("sort_order")
    .eq("workspace_id", workspaceId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return refused("[services] createServiceCategory", lastError, ADD_FAILED);

  const { data, error } = await supabase
    .from("service_categories")
    .insert({
      name: trimmed,
      sort_order: (last?.sort_order ?? 0) + 1,
      workspace_id: workspaceId,
    })
    .select("id, name, sort_order")
    .single();
  if (error || !data) return { ok: false as const, error: error ? categoryNameError(error) : ADD_FAILED };
  return {
    ok: true as const,
    category: {
      id: data.id as string,
      name: data.name as string,
      sortOrder: data.sort_order as number,
    },
    data: await readServicesAdmin(workspaceId),
  };
};

export const updateServiceCategory = async (id: string, name: string) => {
  const { supabase, workspaceId, remapCategory } = await adminWriteScope();
  const categoryId = remapCategory(id);
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Unesite ime tipa." };

  const { data: current, error: loadError } = await supabase
    .from("service_categories")
    .select("name")
    .eq("id", categoryId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (loadError) return refused("[services] updateServiceCategory", loadError);
  if (!current) return { ok: false as const, error: "Tip nije pronađen." };

  const previous = current.name as string;
  if (previous === trimmed) {
    return {
      ok: true as const,
      previous,
      name: trimmed,
      data: await readServicesAdmin(workspaceId),
    };
  }

  const { error } = await supabase
    .from("service_categories")
    .update({ name: trimmed })
    .eq("id", categoryId)
    .eq("workspace_id", workspaceId);
  if (error) return { ok: false as const, error: categoryNameError(error) };

  const { error: cascadeError } = await supabase
    .from("services")
    .update({ category: trimmed })
    .eq("workspace_id", workspaceId)
    .eq("category", previous);
  if (cascadeError) return refused("[services] updateServiceCategory", cascadeError);
  return {
    ok: true as const,
    previous,
    name: trimmed,
    data: await readServicesAdmin(workspaceId),
  };
};

export const deleteServiceCategory = async (id: string) => {
  const { supabase, workspaceId, remapCategory } = await adminWriteScope();
  const categoryId = remapCategory(id);
  const { data: current, error: loadError } = await supabase
    .from("service_categories")
    .select("name")
    .eq("id", categoryId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (loadError) return refused("[services] deleteServiceCategory", loadError, REMOVE_FAILED);
  if (!current) return { ok: false as const, error: "Tip nije pronađen." };

  const { error: clearError } = await supabase
    .from("services")
    .update({ category: "" })
    .eq("workspace_id", workspaceId)
    .eq("category", current.name);
  if (clearError) return refused("[services] deleteServiceCategory", clearError, REMOVE_FAILED);

  const { error } = await supabase
    .from("service_categories")
    .delete()
    .eq("id", categoryId)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[services] deleteServiceCategory", error, REMOVE_FAILED);
  return {
    ok: true as const,
    name: current.name as string,
    data: await readServicesAdmin(workspaceId),
  };
};
export type ServicesAdminData = Awaited<ReturnType<typeof getServicesAdmin>>;
