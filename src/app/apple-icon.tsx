import { APPLE_ICON_SIZE, brandIconImage } from "@/lib/brand-images";

export const runtime = "nodejs";
export const size = APPLE_ICON_SIZE;
export const contentType = "image/png";

export default async function AppleIcon() {
  return brandIconImage(size.width);
}
