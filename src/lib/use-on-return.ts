"use client";

import { useEffect, useRef } from "react";
import { isPageBusy, onReturn } from "@/lib/on-return";

/**
 * Keeps a page that stays open for hours current. Only for what is read, not
 * for a form: a refresh there could take away what was typed.
 */
export const useOnReturn = (refresh: () => void) => {
  const current = useRef(refresh);
  useEffect(() => {
    current.current = refresh;
  }, [refresh]);
  useEffect(
    () => onReturn(document, () => current.current(), Date.now, isPageBusy),
    [],
  );
};
