"use client";

import { useEffect, useState } from "react";
import { formatTime, todayInSalon } from "@/lib/booking";
import { timeToMinutes } from "@/lib/day-grid";

const nowInSalon = () => ({
  dateKey: todayInSalon(),
  minutes: timeToMinutes(formatTime(new Date())),
});

/** Salon-time "now" (date and minutes from midnight), refreshed every half minute. */
export function useSalonNow() {
  const [now, setNow] = useState(nowInSalon);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(nowInSalon()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
