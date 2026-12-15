import { OG_SIZE, brandShareImage } from "@/lib/brand-images";

export const runtime = "nodejs";
export const alt =
  "BezPoziva: sajt za Vaš salon na kome klijenti sami zakazuju";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return brandShareImage();
}
