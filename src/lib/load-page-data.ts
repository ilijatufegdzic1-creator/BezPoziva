import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-session";

type LoadResult<T> =
  | { data: T; error: undefined }
  | { data: null; error: string };

export const loadPageData = async <T>(
  load: () => Promise<T>,
): Promise<LoadResult<T>> => {
  try {
    return { data: await load(), error: undefined };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Greška pri učitavanju.",
    };
  }
};

export const loadAdminPageData = async <T>(load: () => Promise<T>) => {
  if (!(await isAdminAuthenticated())) redirect("/admin");
  const result = await loadPageData(load);
  if (result.error === "Unauthorized") redirect("/admin");
  return result;
};
