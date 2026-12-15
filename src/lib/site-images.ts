import "server-only";

import {
  brandIconImage,
  brandShareImage,
  salonIconImage,
  salonShareImage,
} from "@/lib/brand-images";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { getSiteWorkspace } from "@/lib/tenant";

/**
 * A client's salon carries its own name and colours. The marketing site and
 * our demos carry the BezPoziva brand.
 */
const clientSalon = async () => {
  const site = await getSiteWorkspace();
  if (site.kind !== "client") return null;
  const appearance = await fetchSiteAppearanceByWorkspace(site.id);
  return { name: appearance.salonName, theme: appearance.theme };
};

export const siteIconImage = async (size: number) => {
  const salon = await clientSalon();
  return salon
    ? salonIconImage(size, salon.name, salon.theme)
    : brandIconImage(size);
};

export const siteShareImage = async () => {
  const salon = await clientSalon();
  return salon ? salonShareImage(salon.name, salon.theme) : brandShareImage();
};
