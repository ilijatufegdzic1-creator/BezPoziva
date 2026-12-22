import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type SignedCookieKind =
  | "admin"
  | "field"
  | "ws"
  | "staff"
  // A short-lived pass from /teren into a demo's admin.
  | "owner-link";

type SignedPayload = {
  k: SignedCookieKind;
  v: string;
  exp: number;
};

const signingKey = () => {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const supabaseSecret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!supabaseSecret) return null;
  return createHmac("sha256", supabaseSecret)
    .update("fsdemo-session")
    .digest("base64url");
};

const mac = (key: string, body: string) =>
  createHmac("sha256", key).update(body).digest("base64url");

/** A hash only this app can make, as hex; `purpose` keeps uses apart. */
export const keyedDigest = (purpose: string, value: string) => {
  const key = signingKey();
  if (!key) throw new Error("Missing SESSION_SECRET or SUPABASE_SECRET_KEY");
  return createHmac("sha256", key).update(`${purpose}:${value}`).digest("hex");
};

export const safeEqual = (left: string, right: string) =>
  timingSafeEqual(
    createHash("sha256").update(left).digest(),
    createHash("sha256").update(right).digest(),
  );

export const signValue = (
  kind: SignedCookieKind,
  value: string,
  maxAgeSeconds: number,
) => {
  const key = signingKey();
  if (!key) throw new Error("Missing SESSION_SECRET or SUPABASE_SECRET_KEY");
  const payload: SignedPayload = {
    k: kind,
    v: value,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${mac(key, body)}`;
};

export const verifyValue = (
  kind: SignedCookieKind,
  token: string | null | undefined,
) => {
  if (!token) return null;
  const key = signingKey();
  if (!key) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), mac(key, body))) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Partial<SignedPayload>;
    if (payload.k !== kind || typeof payload.v !== "string") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
      return null;
    }
    return payload.v;
  } catch {
    return null;
  }
};
