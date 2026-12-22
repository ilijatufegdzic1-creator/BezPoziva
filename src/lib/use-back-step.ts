"use client";

import { useEffect, useRef } from "react";
import { createBackSteps } from "@/lib/back-steps";

let shared: ReturnType<typeof createBackSteps> | null = null;
const backSteps = () => (shared ??= createBackSteps(window));

/**
 * While `active`, the browser's back button calls `onBack` instead of leaving
 * the page. The last one to become active is the first to go.
 */
export const useBackStep = (active: boolean, onBack: () => void) => {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    const steps = backSteps();
    if (!active) return;
    return steps.open({ onBack: () => latest.current() });
  }, [active]);
};
