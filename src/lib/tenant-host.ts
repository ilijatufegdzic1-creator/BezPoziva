/** Client salons get `<slug>.bezpoziva.rs` the moment they are created. */
export const SALON_BASE_DOMAIN = "bezpoziva.rs";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isWorkspaceId = (value: string) => UUID_RE.test(value);

export const SLUG_RE = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;

/** Subdomains that must never become a salon address. */
const RESERVED_SLUGS = new Set([
  "www",
  "admin",
  "api",
  "app",
  "teren",
  "site",
  "mail",
  "staging",
  "demo",
  "frizer-demo",
  "kozmeticki-demo",
]);

const LATIN: Record<string, string> = {
  č: "c",
  ć: "c",
  š: "s",
  ž: "z",
  đ: "dj",
};

/** "Studio Šik & Co" -> "studio-sik-co". */
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[čćšžđ]/g, (letter) => LATIN[letter] ?? letter)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");

export const isValidSlug = (slug: string) =>
  SLUG_RE.test(slug) && !RESERVED_SLUGS.has(slug);

export const slugHost = (slug: string) => `${slug}.${SALON_BASE_DOMAIN}`;

/**
 * Host header -> the form stored in `workspace_hosts`: lower case, without
 * port, trailing dot or a leading "www.".
 */
export const normalizeHost = (raw: string | null | undefined) => {
  let host = (raw ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (!host) return "";
  // An IPv6 literal such as [::1]:3000 has no salon behind it.
  if (host.startsWith("[")) return "";
  host = host.replace(/:\d+$/, "").replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  return /^[a-z0-9.-]+$/.test(host) ? host : "";
};

/**
 * A domain typed by a person ("https://www.MojSalon.rs/") -> stored host, or
 * "" when it is not a domain name.
 */
export const parseCustomDomain = (input: string) => {
  const trimmed = input.trim().toLowerCase();
  const withoutScheme = trimmed.replace(/^[a-z]+:\/\//, "");
  const host = normalizeHost(withoutScheme.split(/[/?#]/)[0]);
  if (!host || !host.includes(".")) return "";
  if (host.split(".").some((label) => !label || label.length > 63)) return "";
  return host;
};

/**
 * In development `luna.localhost:3000` stands for `luna.bezpoziva.rs`, so
 * every salon can be opened locally under its own host.
 */
export const lookupHostFor = (host: string, allowLocalAlias: boolean) => {
  if (allowLocalAlias && host.endsWith(".localhost")) {
    const label = host.slice(0, -".localhost".length);
    return label && !label.includes(".") ? slugHost(label) : host;
  }
  return host;
};

/**
 * Where a salon's host is opened from the place this request came in on. In
 * development `luna.bezpoziva.rs` is `luna.localhost:<port>`, the same alias
 * `lookupHostFor` reads back.
 */
export const salonOriginFrom = (host: string, requestHost: string) => {
  const [name = "", port = ""] = requestHost.trim().toLowerCase().split(":");
  if (name !== "localhost" && !name.endsWith(".localhost")) {
    return `https://${host}`;
  }
  const label = isSalonSubdomain(host)
    ? host.slice(0, -`.${SALON_BASE_DOMAIN}`.length)
    : host;
  return `http://${label}.localhost${port ? `:${port}` : ""}`;
};

/** One of our own subdomains, e.g. a mistyped salon address. */
export const isSalonSubdomain = (host: string) =>
  host.endsWith(`.${SALON_BASE_DOMAIN}`);
