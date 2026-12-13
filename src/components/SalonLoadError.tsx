"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RouteError } from "@/components/RouteError";

export function SalonLoadError({ message }: { message: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <RouteError
      message={pending ? "Učitavanje…" : message}
      onRetry={() => {
        setPending(true);
        router.refresh();
      }}
    />
  );
}
