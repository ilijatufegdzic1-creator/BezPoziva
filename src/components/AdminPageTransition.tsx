"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatedView } from "@/components/AnimatedView";

type Direction = "forward" | "back";

function pathDepth(pathname: string) {
  return pathname.split("/").filter(Boolean).length;
}

export function AdminPageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [transition, setTransition] = useState<{
    path: string;
    direction: Direction;
    animate: boolean;
  }>({ path: pathname, direction: "forward", animate: false });

  let current = transition;
  if (transition.path !== pathname) {
    current = {
      path: pathname,
      direction:
        pathDepth(pathname) < pathDepth(transition.path) ? "back" : "forward",
      animate: true,
    };
    setTransition(current);
  }

  if (!current.animate) {
    return children;
  }

  return (
    <AnimatedView viewKey={pathname} direction={current.direction}>
      {children}
    </AnimatedView>
  );
}
