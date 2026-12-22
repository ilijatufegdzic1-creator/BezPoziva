import { redirect, unstable_rethrow } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { LOAD_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";

const SIGNED_OUT = "Unauthorized";

type LoadResult<T> =
  | { data: T; error: undefined }
  | { data: null; error: string };

/** The page's data, or what to say in its place when it could not be read. */
export const loadPageData = async <T>(
  load: () => Promise<T>,
): Promise<LoadResult<T>> => {
  try {
    return { data: await load(), error: undefined };
  } catch (error) {
    // Next.js steers the page with some errors; those are not ours to catch.
    unstable_rethrow(error);
    const signedOut = error instanceof Error && error.message === SIGNED_OUT;
    if (!signedOut) reportError("[page] load", error);
    return { data: null, error: signedOut ? SIGNED_OUT : LOAD_FAILED };
  }
};

export const loadAdminPageData = async <T>(load: () => Promise<T>) => {
  if (!(await isAdminAuthenticated())) redirect("/admin");
  const result = await loadPageData(load);
  if (result.error === SIGNED_OUT) redirect("/admin");
  return result;
};
