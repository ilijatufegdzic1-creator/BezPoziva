import { OG_SIZE, brandShareImage } from "@/lib/brand-images";

export const runtime = "nodejs";
export const alt =
  "BezPoziva.rs - Olakšajte zakazivanje Vama i Vašim klijentima";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return brandShareImage();
}
