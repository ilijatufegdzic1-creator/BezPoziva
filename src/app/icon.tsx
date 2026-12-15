import { ICON_SIZE, } from "@/lib/brand-images";
import { siteIconImage } from "@/lib/site-images";

export const runtime = "nodejs";
export const size = ICON_SIZE;
export const contentType = "image/png";

export default async function Icon() {
  return siteIconImage(size.width);
}
