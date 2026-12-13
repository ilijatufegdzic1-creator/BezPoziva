"use client";

import { useEffect, type ReactNode } from "react";

export function AdminFontScope({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const extras = className.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...extras);
    return () => {
      document.documentElement.classList.remove(...extras);
    };
  }, [className]);

  return children;
}
