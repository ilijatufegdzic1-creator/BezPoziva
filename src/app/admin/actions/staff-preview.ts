"use server";

import { adminWriteScope } from "@/lib/admin/scope";
import { getEmployees } from "@/lib/admin/catalog";
import { reportError } from "@/lib/report-error";
import { clearStaffPreview, setStaffPreview } from "@/lib/staff-session";

/**
 * „Kako zaposleni vidi“: lets the admin into /tim as one of the salon's
 * employees, the first one unless another is named. No personal link is made
 * or used. A demo guest gets their own copy of the salon first, because what
 * is changed on that page is changed for real.
 */
export const openStaffPreview = async (employeeId?: string) => {
  try {
    const { workspaceId, remapEmployee } = await adminWriteScope({
      publicData: false,
    });
    const employees = await getEmployees(workspaceId);
    const wanted = employeeId ? remapEmployee(String(employeeId)) : null;
    const employee = wanted
      ? employees.find((item) => item.id === wanted)
      : employees[0];
    if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };
    await setStaffPreview(employee.id, workspaceId);
    return { ok: true as const };
  } catch (error) {
    reportError("[admin] staff preview", error);
    return { ok: false as const, error: "Prikaz nije otvoren. Pokušajte ponovo." };
  }
};

export const closeStaffPreview = async () => {
  await clearStaffPreview();
};
