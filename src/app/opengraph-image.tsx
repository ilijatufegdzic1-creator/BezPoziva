import { OG_SIZE } from "@/lib/brand-images";
import { siteShareImage } from "@/lib/site-images";

export const runtime = "nodejs";
export const alt = "Online zakazivanje termina";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return siteShareImage();
}
