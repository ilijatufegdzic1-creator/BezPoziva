import { ICON_SIZE, brandIconImage } from "@/lib/brand-images";

export const runtime = "nodejs";
export const size = ICON_SIZE;
export const contentType = "image/png";

export default async function Icon() {
  return brandIconImage(size.width);
}
