import type { CSSProperties } from "react";

/**
 * Which scene an animated element belongs to. `at` moves its start inside the
 * scene, as a part of the scene's length.
 */
export const scene = (index: number, at = 0) =>
  ({ "--scene": index, "--at": at }) as CSSProperties;

/** The ring that plays a finger's tap. */
export const TAP = "site-flow-tap absolute rounded-full border-2 border-accent bg-accent/30";

/** A screen that covers the phone and stays hidden until its scene. */
export const SCREEN = "site-flow-late absolute inset-0 flex flex-col text-left";

/** Children share one cell, so they can swap without moving the layout. */
export const STACK = "grid [&>*]:col-start-1 [&>*]:row-start-1";
