"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { lockPageScroll, unlockPageScroll } from "@/lib/page-scroll-lock";

const subscribe = () => () => {};

export function ModalPortal({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!mounted) return;
    lockPageScroll();
    return () => {
      unlockPageScroll();
    };
  }, [mounted]);

  if (!mounted) return null;
  // Inside the element that carries the site's colours and fonts, so a dialog
  // looks like the page it opened from and not like the default theme.
  return createPortal(
    children,
    document.getElementById("appearance-root") ?? document.body,
  );
}
