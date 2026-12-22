"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCalendarAppointmentsOnly } from "@/app/admin/actions/appointments";
import type { Appointment } from "@/lib/booking";
import {
  type CalendarDayState,
  type CalendarRange,
  rangeHolds,
  widenRange,
} from "@/lib/calendar-range";
import { errorText } from "@/lib/error-text";
import { useOnReturn } from "@/lib/use-on-return";

type Loaded = { appointments: Appointment[]; range: CalendarRange };

const NO_DAYS: CalendarRange = { from: "", to: "" };

/**
 * The appointments of a calendar page: the days the server sent with it, and
 * more as they are opened. One stretch of days is held and read as a whole,
 * so every reading also brings what happened elsewhere meanwhile.
 */
export const useCalendarAppointments = ({
  initial,
  employeeId,
  onError,
}: {
  initial: Loaded | null;
  /** Only this employee's (their own page). */
  employeeId?: string;
  /** Re-reading what is on screen did not work. */
  onError: (message: string) => void;
}) => {
  const [loaded, setLoaded] = useState<Loaded>(
    initial ?? { appointments: [], range: NO_DAYS },
  );
  const [failed, setFailed] = useState(false);
  // A page sent anew brings its own appointments: in a demo guest's fresh
  // copy of the salon every id is new, so nothing older may stay.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    setSeenInitial(initial);
    if (initial) setLoaded(initial);
  }

  // The days asked for so far; the ones in `loaded` have arrived.
  const wanted = useRef(loaded.range);
  const latest = useRef(0);

  const read = useCallback(
    async (quiet: boolean) => {
      // The page itself did not load; there is nothing to add to.
      if (!wanted.current.from) return;
      const request = ++latest.current;
      const range = wanted.current;
      try {
        const appointments = await getCalendarAppointmentsOnly(range, employeeId);
        // A newer reading started meanwhile; its result wins.
        if (request !== latest.current) return;
        setLoaded({ appointments, range });
        setFailed(false);
      } catch (error) {
        if (request !== latest.current) return;
        setFailed(true);
        if (quiet) return;
        onError(errorText(error, "Greška pri učitavanju."));
      }
    },
    [employeeId, onError],
  );

  // Days opened before the page was sent anew are read again.
  const lastInitial = useRef(initial);
  useEffect(() => {
    if (lastInitial.current === initial) return;
    lastInitial.current = initial;
    if (!initial) return;
    wanted.current = wanted.current.from
      ? widenRange(initial.range, wanted.current)
      : initial.range;
    // Anything still on its way was asked for before this page was made.
    latest.current += 1;
    if (wanted.current !== initial.range) void read(true);
  }, [initial, read]);

  /** After a change: what is on screen, read again. */
  const refresh = useCallback(() => read(false), [read]);
  // Without a word when it fails: nobody asked, and a phone just woken up is
  // often not online yet.
  useOnReturn(() => void read(true));

  /** Days about to be shown; read only when they are not here yet. */
  const needDays = useCallback(
    (days: CalendarRange) => {
      const next = widenRange(wanted.current, days);
      if (next === wanted.current && !failed) return;
      wanted.current = next;
      setFailed(false);
      void read(true);
    },
    [failed, read],
  );

  const setAppointments = useCallback(
    (change: (current: Appointment[]) => Appointment[]) =>
      setLoaded((current) => ({
        ...current,
        appointments: change(current.appointments),
      })),
    [],
  );

  const dayState = (dateKey: string): CalendarDayState =>
    rangeHolds(loaded.range, dateKey) ? "ready" : failed ? "failed" : "loading";

  return {
    appointments: loaded.appointments,
    setAppointments,
    refresh,
    needDays,
    dayState,
  };
};
