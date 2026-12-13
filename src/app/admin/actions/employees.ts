"use server";

import {
  type BusinessHours,
  hoursForEmployee,
  hoursFromRows,
  INITIAL_HOURS,
  mapServiceRow,
  SERVICE_SELECT_COLUMNS,
} from "@/lib/booking";
import {
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import { hoursInputError } from "@/lib/admin/catalog";

export const createEmployee = async (name: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const trimmed = name.trim();
  if (!trimmed) return { ok: false as const, error: "Unesite ime zaposlenog." };

  const { data, error } = await supabase
    .from("employees")
    .insert({ name: trimmed, workspace_id: workspaceId })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false as const, error: error?.message ?? "Neuspelo dodavanje." };
  }

  const { error: hoursError } = await supabase.from("employee_hours").insert(
    INITIAL_HOURS.map((item) => ({
      employee_id: data.id,
      day: item.day,
      enabled: item.enabled,
      start_time: item.start,
      end_time: item.end,
    })),
  );

  if (hoursError) {
    return { ok: false as const, error: hoursError.message };
  }

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select("id")
    .eq("workspace_id", workspaceId);

  if (servicesError) {
    return { ok: false as const, error: servicesError.message };
  }

  if ((services ?? []).length > 0) {
    const { error: linkError } = await supabase.from("employee_services").insert(
      (services ?? []).map((item) => ({
        employee_id: data.id,
        service_id: item.id,
      })),
    );
    if (linkError) return { ok: false as const, error: linkError.message };
  }

  return { ok: true as const, id: data.id as string };
};

export const deleteEmployee = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const employeeId = remapEmployee(id);
  const { count, error: countError } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);

  if (countError) return { ok: false as const, error: countError.message };
  if ((count ?? 0) <= 1) {
    return { ok: false as const, error: "Mora ostati bar jedan zaposleni." };
  }

  const { error } = await supabase
    .from("employees")
    .delete()
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId);
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
};

export const getEmployeeHours = async (id: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminScope();
  const employeeId = remapEmployee(id);
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id, name, description")
    .eq("id", employeeId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (employeeError) throw new Error(employeeError.message);
  if (!employee) return null;

  const [
    { data: hours, error: hoursError },
    { data: links, error: linksError },
    { data: services, error: servicesError },
    { data: salonHours, error: salonHoursError },
  ] = await Promise.all([
    supabase
      .from("employee_hours")
      .select("employee_id, day, enabled, start_time, end_time")
      .eq("employee_id", employeeId),
    supabase
      .from("employee_services")
      .select("employee_id, service_id")
      .eq("employee_id", employeeId),
    supabase
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("salon_hours")
      .select("day, enabled, start_time, end_time")
      .eq("workspace_id", workspaceId),
  ]);

  if (hoursError) throw new Error(hoursError.message);
  if (linksError) throw new Error(linksError.message);
  if (servicesError) throw new Error(servicesError.message);
  if (salonHoursError) throw new Error(salonHoursError.message);

  return {
    id: employee.id as string,
    name: employee.name as string,
    description: ((employee.description as string | null) ?? "").trim(),
    hours: hoursForEmployee(hours ?? [], employee.id as string),
    salonHours: hoursFromRows(salonHours ?? []),
    serviceIds: (links ?? []).map((item) => item.service_id as string),
    services: (services ?? []).map((item) =>
      mapServiceRow(item as Parameters<typeof mapServiceRow>[0]),
    ),
  };
};
export const updateEmployeeHours = async (
  employeeId: string,
  hours: BusinessHours[],
) => {
  const hoursError = hoursInputError(hours);
  if (hoursError) return { ok: false as const, error: hoursError };
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const id = remapEmployee(employeeId);
  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const { error } = await supabase.from("employee_hours").upsert(
    hours.map((item) => ({
      employee_id: id,
      day: item.day,
      enabled: item.enabled,
      start_time: item.start,
      end_time: item.end,
    })),
    { onConflict: "employee_id,day" },
  );

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
};

export const setEmployeeService = async (
  employeeId: string,
  serviceId: string,
  enabled: boolean,
) => {
  const { supabase, workspaceId, remapEmployee, remapService } =
    await adminWriteScope();
  const nextEmployeeId = remapEmployee(employeeId);
  const nextServiceId = remapService(serviceId);
  const [{ data: employee }, { data: service }] = await Promise.all([
    supabase
      .from("employees")
      .select("id")
      .eq("id", nextEmployeeId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id")
      .eq("id", nextServiceId)
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);
  if (!employee || !service) {
    return { ok: false as const, error: "Nepoznat zaposleni ili usluga." };
  }

  if (enabled) {
    const { error } = await supabase
      .from("employee_services")
      .upsert({ employee_id: nextEmployeeId, service_id: nextServiceId });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  }

  const { error } = await supabase
    .from("employee_services")
    .delete()
    .eq("employee_id", nextEmployeeId)
    .eq("service_id", nextServiceId);

  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
};

export type EmployeeHoursData = Awaited<ReturnType<typeof getEmployeeHours>>;
