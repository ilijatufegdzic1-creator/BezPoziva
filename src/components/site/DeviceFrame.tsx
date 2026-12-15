import Image from "next/image";
import { SHOTS, type ShotId } from "@/components/site/shots";

/**
 * A screenshot inside a plain phone body. `crop` shows only the top part of
 * the screen (as a width / height ratio) when the rest is empty.
 */
export function PhoneFrame({
  shot,
  alt,
  className,
  crop,
  eager = false,
  sizes = "(max-width: 48rem) 64vw, 300px",
}: {
  shot: ShotId;
  alt: string;
  className?: string;
  crop?: string;
  eager?: boolean;
  sizes?: string;
}) {
  return (
    <div className={`site-phone ${className ?? ""}`}>
      <div
        className="relative overflow-hidden rounded-[inherit]"
        style={crop ? { aspectRatio: crop } : undefined}
      >
        <Image
          src={SHOTS[shot]}
          alt={alt}
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          className={
            crop ? "absolute inset-0 h-full w-full object-cover object-top" : "block h-auto w-full"
          }
        />
      </div>
    </div>
  );
}

/** A wide screenshot inside a browser window. */
export function BrowserFrame({
  shot,
  alt,
  className,
  sizes = "(max-width: 64rem) 100vw, 640px",
}: {
  shot: ShotId;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  return (
    <div className={`site-browser ${className ?? ""}`}>
      <div className="flex h-8 items-center gap-1.5 px-3.5" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-background/35" />
        <span className="h-2 w-2 rounded-full bg-background/35" />
        <span className="h-2 w-2 rounded-full bg-background/35" />
      </div>
      <Image src={SHOTS[shot]} alt={alt} sizes={sizes} className="block h-auto w-full" />
    </div>
  );
}
