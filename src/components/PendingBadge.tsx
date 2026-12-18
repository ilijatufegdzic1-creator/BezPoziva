"use client";

import { useState } from "react";

/**
 * How many reservations wait for an answer. It pops when the number changes
 * while the page is open, and not when the page loads with it.
 */
export function PendingBadge({
  count,
  className,
}: {
  count: number;
  className: string;
}) {
  const [seen, setSeen] = useState(count);
  const [changed, setChanged] = useState(false);
  if (seen !== count) {
    setSeen(count);
    setChanged(true);
  }

  return (
    <span
      // A new number is a new element, so the pop plays again.
      key={count}
      className={`${className}${changed ? " badge-pop" : ""}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
