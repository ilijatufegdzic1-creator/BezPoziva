"use client";

import type { ReactNode } from "react";

type AnimatedViewProps = {
  viewKey: string;
  direction?: "forward" | "back";
  children: ReactNode;
  className?: string;
};

export function AnimatedView({
  viewKey,
  direction = "forward",
  children,
  className = "",
}: AnimatedViewProps) {
  return (
    <div
      key={viewKey}
      className={`${direction === "back" ? "animate-view-back" : "animate-view-in"} ${className}`}
    >
      {children}
    </div>
  );
}
