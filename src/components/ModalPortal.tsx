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
  return createPortal(children, document.body);
}
