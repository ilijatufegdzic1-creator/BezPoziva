"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;
const subscribeToClock = (onTick: () => void) => {
  const timer = window.setInterval(onTick, TICK_MS);
  return () => window.clearInterval(timer);
};
const clockNow = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
/** The server has no "now" to agree on with the browser. */
const noClock = () => null;

/** The current moment, refreshed every half minute; null on the server. */
export const useNowMs = () =>
  useSyncExternalStore(subscribeToClock, clockNow, noClock);
