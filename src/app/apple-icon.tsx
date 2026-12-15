import { APPLE_ICON_SIZE, } from "@/lib/brand-images";
import { siteIconImage } from "@/lib/site-images";

export const runtime = "nodejs";
export const size = APPLE_ICON_SIZE;
export const contentType = "image/png";

export default async function AppleIcon() {
  return siteIconImage(size.width);
}
