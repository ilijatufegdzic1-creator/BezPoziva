"use client";

import { useSyncExternalStore } from "react";

/**
 * The promotion being edited, kept for the life of the browser tab. A reload,
 * the back button or a look at another admin page leaves it in place; it goes
 * when the promotion is saved, deleted or the changes are discarded.
 */
const STORAGE_KEY = "admin:promo-draft:v1";

let cached: string | null | undefined;
const listeners = new Set<() => void>();

const read = () => {
  if (cached === undefined) {
    try {
      cached = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      cached = null;
    }
  }
  return cached;
};

const write = (value: string | null) => {
  cached = value;
  try {
    if (value === null) window.sessionStorage.removeItem(STORAGE_KEY);
    else window.sessionStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Storage is off or full: the draft still lives in memory for this visit.
  }
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const serverSnapshot = () => null;

/** The stored draft as text; null when there is none (and on the server). */
export const useStoredPromoDraft = () =>
  useSyncExternalStore(subscribe, read, serverSnapshot);

export const readStoredPromoDraft = () => read();

export const writeStoredPromoDraft = (value: string) => write(value);

export const clearStoredPromoDraft = () => write(null);
