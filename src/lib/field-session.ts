import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { signValue, verifyValue } from "@/lib/signed-cookie";

export const FIELD_COOKIE = "fsdemo_field";
const FIELD_SESSION_MAX_AGE = 60 * 60 * 12;
export type FieldRole = "worker" | "owner";

export const getFieldRole = async (): Promise<FieldRole | null> => {
  const value = verifyValue("field", (await cookies()).get(FIELD_COOKIE)?.value);
  return value === "owner" || value === "worker" ? value : null;
};

export const requireFieldRole = async (role: FieldRole) => {
  const current = await getFieldRole();
  if (current !== role) throw new Error("Unauthorized");
};

/** For owner-only pages: anyone else lands on the field login. */
export const requireOwnerPage = async () => {
  if ((await getFieldRole()) !== "owner") redirect("/teren");
};

export const setFieldRoleCookie = async (role: FieldRole) => {
  (await cookies()).set(
    FIELD_COOKIE,
    signValue("field", role, FIELD_SESSION_MAX_AGE),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: FIELD_SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    },
  );
};

export const clearFieldRoleCookie = async () => {
  (await cookies()).delete(FIELD_COOKIE);
};
