/** Where else a salon is found; empty when it has not said. */
export type SalonLinks = { instagramUrl: string; googleReviewUrl: string };

export const NO_SALON_LINKS: SalonLinks = { instagramUrl: "", googleReviewUrl: "" };

export const SALON_LINKS_COLUMNS = "instagram_url, google_review_url";

const MAX_LINK = 500;

const parseUrl = (value: string) => {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.username || url.password || url.port ? null : url;
  } catch {
    return null;
  }
};

const USERNAME = /^[a-z0-9._]{1,30}$/i;

/**
 * „@studioluna“, „studioluna“ or the address of the profile, as one address;
 * null when it is none of them.
 */
export const normalizeInstagram = (value: string): string | null => {
  const input = value.trim();
  if (!input) return "";
  let name = input.replace(/^@/, "");
  if (/[/:]/.test(name)) {
    const url = parseUrl(name);
    if (!url || !/^(www\.|m\.)?instagram\.com$/i.test(url.hostname)) return null;
    name = url.pathname.split("/").filter(Boolean)[0] ?? "";
  }
  return USERNAME.test(name) ? `https://www.instagram.com/${name}/` : null;
};

export const instagramName = (url: string) => {
  const name = url.match(/instagram\.com\/([^/]+)/)?.[1];
  return name ? `@${name}` : "Instagram";
};

/** Google's own addresses for a place: the short ones and the search page. */
const GOOGLE_HOST =
  /^(g\.page|g\.co|goo\.gl|maps\.app\.goo\.gl|share\.google|([a-z]+\.)?google\.(com|rs|me|ba|hr))$/i;

/** The link „Zatražite recenzije“ gives; null when it is not Google's. */
export const normalizeGoogleReview = (value: string): string | null => {
  const input = value.trim();
  if (!input) return "";
  if (input.length > MAX_LINK) return null;
  const url = parseUrl(input);
  if (!url || !GOOGLE_HOST.test(url.hostname)) return null;
  url.protocol = "https:";
  return url.toString();
};

/** From a site_settings row; a link that does not check out is left out. */
export const salonLinksFromRow = (
  row: Record<string, unknown> | null | undefined,
): SalonLinks => {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    instagramUrl: normalizeInstagram(text(row?.instagram_url)) ?? "",
    googleReviewUrl: normalizeGoogleReview(text(row?.google_review_url)) ?? "",
  };
};
