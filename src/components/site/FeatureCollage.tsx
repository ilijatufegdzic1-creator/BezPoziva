"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useInView } from "@/components/site/useInView";
import type {
  MarketingFeatureImage,
  MarketingFeatureLayout,
} from "@/lib/marketing";
import { lockPageScroll, unlockPageScroll } from "@/lib/page-scroll-lock";

const polaroid =
  "overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface p-1.5 shadow-[0_16px_36px_rgba(0,0,0,0.38)]";

const Shot = ({
  image,
  className,
  aspect = "aspect-[9/16]",
  imageClass = "object-cover object-top",
  onOpen,
}: {
  image: MarketingFeatureImage;
  className?: string;
  aspect?: string;
  imageClass?: string;
  onOpen?: () => void;
}) => {
  const frame = (
    <div className={`${polaroid} ${className ?? ""}`}>
      <div className={`relative ${aspect} overflow-hidden rounded-xl`}>
        <Image
          src={image.src}
          alt={image.alt}
          fill
          quality={90}
          sizes="(max-width: 48rem) 100vw, 28rem"
          className={imageClass}
        />
      </div>
    </div>
  );

  if (!onOpen) return frame;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative block w-full text-left"
      aria-label={`Povećaj: ${image.alt}`}
    >
      {frame}
      <span className="pointer-events-none absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-lg font-medium leading-none text-on-accent shadow-[0_8px_18px_rgba(0,0,0,0.35)]">
        +
      </span>
    </button>
  );
};

const FAN_MOTION =
  "transition-[left,top,rotate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const FAN_CLOSED = "left-[33%] top-[6%] rotate-0";

const LookFan = ({ images }: { images: MarketingFeatureImage[] }) => {
  const [ref, open] = useInView<HTMLDivElement>(0.35);
  const [first, second, third, fourth] = images;
  if (!first) return null;

  return (
    <div
      ref={ref}
      className="relative hidden min-h-[26rem] md:block lg:min-h-[30rem]"
    >
      {second ? (
        <Shot
          image={second}
          className={`absolute z-10 w-[33%] origin-bottom delay-150 ${FAN_MOTION} ${
            open ? "left-0 top-[14%] rotate-[-14deg]" : FAN_CLOSED
          }`}
        />
      ) : null}
      <Shot
        image={first}
        className={`absolute z-30 w-[34%] origin-bottom ${FAN_MOTION} ${
          open ? "left-[21%] top-[2%] rotate-[-4deg]" : FAN_CLOSED
        }`}
      />
      {third ? (
        <Shot
          image={third}
          className={`absolute z-20 w-[33%] origin-bottom ${FAN_MOTION} ${
            open ? "left-[45%] top-[4%] rotate-[5deg]" : FAN_CLOSED
          }`}
        />
      ) : null}
      {fourth ? (
        <Shot
          image={fourth}
          className={`absolute z-10 w-[33%] origin-bottom delay-150 ${FAN_MOTION} ${
            open ? "left-[67%] top-[14%] rotate-[14deg]" : FAN_CLOSED
          }`}
        />
      ) : null}
    </div>
  );
};

const DesktopCollage = ({
  layout,
  images,
}: {
  layout: MarketingFeatureLayout;
  images: MarketingFeatureImage[];
}) => {
  const [first, second, third, fourth] = images;
  if (!first) return null;

  if (layout === "phone") {
    return (
      <div className="relative hidden min-h-[28rem] md:block lg:min-h-[32rem]">
        <Shot
          image={first}
          className="absolute left-[2%] top-[2%] z-10 w-[64%] rotate-[-6deg]"
        />
        {second ? (
          <Shot
            image={second}
            aspect="aspect-[4/5]"
            className="absolute bottom-[2%] right-0 z-20 w-[48%] rotate-[7deg]"
          />
        ) : null}
      </div>
    );
  }

  if (layout === "admin") {
    return (
      <div className="relative hidden min-h-[34rem] md:block lg:min-h-[36rem]">
        <Shot
          image={first}
          className="absolute left-[4%] top-[2%] z-10 w-[52%] rotate-[-4deg]"
        />
        {second ? (
          <Shot
            image={second}
            className="absolute right-0 top-0 z-20 w-[38%] rotate-[6deg]"
          />
        ) : null}
        {third ? (
          <Shot
            image={third}
            className="absolute bottom-0 right-[2%] z-[15] w-[40%] rotate-[-6deg]"
          />
        ) : null}
        {fourth ? (
          <Shot
            image={fourth}
            className="absolute bottom-0 left-0 z-[25] w-[42%] rotate-[5deg]"
          />
        ) : null}
      </div>
    );
  }

  if (layout === "look") {
    return <LookFan images={images} />;
  }

  if (second) {
    return (
      <div className="hidden grid-cols-2 items-center gap-4 md:grid">
        <Shot image={first} aspect="aspect-[519/801]" />
        <Shot
          image={second}
          aspect="aspect-[127/68]"
          imageClass="object-contain object-top"
        />
      </div>
    );
  }

  return (
    <div className="relative hidden min-h-[20rem] md:block lg:min-h-[22rem]">
      <Shot
        image={first}
        aspect="aspect-[16/10]"
        imageClass="object-contain object-top"
        className="absolute left-[4%] top-[8%] w-[92%] rotate-[-3deg]"
      />
    </div>
  );
};

export function FeatureCollage({
  layout,
  images,
}: {
  layout: MarketingFeatureLayout;
  images: MarketingFeatureImage[];
}) {
  const [open, setOpen] = useState<MarketingFeatureImage | null>(null);
  const [closing, setClosing] = useState(false);
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);
  const naturalRef = useRef<{ w: number; h: number } | null>(null);

  const updateFit = useCallback(() => {
    const natural = naturalRef.current;
    if (!natural) return;
    const pad = 12;
    const maxW = window.innerWidth * 0.9 - pad;
    const maxH = window.innerHeight * 0.9 - pad;
    const scale = Math.min(maxW / natural.w, maxH / natural.h);
    setFit({
      w: Math.max(1, Math.round(natural.w * scale)),
      h: Math.max(1, Math.round(natural.h * scale)),
    });
  }, []);

  const close = useCallback(() => {
    if (!open || closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setOpen(null);
      setClosing(false);
    }, 220);
  }, [open, closing]);

  useEffect(() => {
    if (!open) return;
    lockPageScroll();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updateFit);
    return () => {
      unlockPageScroll();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updateFit);
    };
  }, [open, close, updateFit]);

  if (images.length === 0) return null;

  return (
    <div>
      <div
        className={`grid gap-3 md:hidden ${layout === "review" ? "items-center" : "items-start"} ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}
      >
        {images.map((image) => (
          <Shot
            key={image.src}
            image={image}
            aspect={
              layout === "review"
                ? image.src.includes("statistika")
                  ? "aspect-[519/801]"
                  : images.length > 1
                    ? "aspect-[127/68]"
                    : "aspect-[16/10]"
                : image.src.includes("telegram-notice")
                  ? "aspect-[4/5]"
                  : "aspect-[9/16]"
            }
            imageClass={
              layout === "review"
                ? "object-contain object-top"
                : "object-cover object-top"
            }
            className={images.length === 1 ? "mx-auto w-[88%]" : undefined}
            onOpen={() => {
              naturalRef.current = null;
              setFit(null);
              setOpen(image);
            }}
          />
        ))}
      </div>
      <DesktopCollage layout={layout} images={images} />
      {open ? (
        <div
          className={`fixed inset-0 z-[80] flex items-center justify-center bg-black/72 md:hidden ${
            closing ? "animate-modal-backdrop-out" : "animate-modal-backdrop"
          }`}
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-label={open.alt}
        >
          <div
            className={`relative cursor-pointer overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface p-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.55)] ${
              closing ? "animate-modal-panel-out" : "animate-modal-panel"
            }`}
            onClick={close}
          >
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-accent text-base font-medium leading-none text-on-accent shadow-[0_8px_18px_rgba(0,0,0,0.35)]"
              aria-label="Zatvori"
            >
              X
            </button>
            <Image
              src={open.src}
              alt={open.alt}
              width={fit?.w ?? 900}
              height={fit?.h ?? 900}
              quality={90}
              sizes="90vw"
              onLoad={(event) => {
                const img = event.currentTarget;
                naturalRef.current = {
                  w: img.naturalWidth,
                  h: img.naturalHeight,
                };
                updateFit();
              }}
              style={
                fit
                  ? { width: fit.w, height: fit.h }
                  : { maxWidth: "calc(90vw - 12px)", maxHeight: "calc(90dvh - 12px)" }
              }
              className="max-w-none rounded-xl"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
