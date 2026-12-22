import type { CSSProperties } from "react";

/** Phone screenshots are 375 × 812 points at 2.4 pixels per point. */
const SHOT = { width: 900, height: 1949 };

type Box = { left: number; top: number; width: number; height: number };

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** Puts a piece over a phone screenshot, by its pixels in the screenshot. */
export const place = ({ left, top, width, height }: Box): CSSProperties => ({
  left: share(left, SHOT.width),
  top: share(top, SHOT.height),
  width: share(width, SHOT.width),
  height: share(height, SHOT.height),
});

/** The middle of such a piece, where a finger taps. */
export const middle = ({ left, top, width, height }: Box): CSSProperties => ({
  left: share(left + width / 2, SHOT.width),
  top: share(top + height / 2, SHOT.height),
});
