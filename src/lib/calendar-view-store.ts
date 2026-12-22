import { useSyncExternalStore } from "react";

export type CalendarView = "list" | "grid";

const STORAGE_KEY = "bezpoziva:termini-prikaz";
const NARROW_QUERY = "(max-width: 767px)";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

const readSaved = (): CalendarView | null => {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "list" || value === "grid" ? value : null;
  } catch {
    // Private mode or storage switched off: the choice lasts for the visit.
    return null;
  }
};

/** Keeps „Lista“ or „Raspored“ for the next time the calendar is opened. */
export const saveCalendarView = (view: CalendarView) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Nothing to keep it in.
  }
  for (const listener of listeners) listener();
};

/** The view picked on this device before; null when none was picked. */
export const useSavedCalendarView = () =>
  useSyncExternalStore(subscribe, readSaved, () => null);

const subscribeNarrow = (listener: () => void) => {
  const media = window.matchMedia(NARROW_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

/** A phone's width: side-by-side columns do not fit there. */
export const useNarrowScreen = () =>
  useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
