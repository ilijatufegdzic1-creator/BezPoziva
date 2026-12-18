"use client";

import { useState } from "react";
import type { SiteAdminData } from "@/app/admin/actions/site";
import { AppearanceSection } from "./AppearanceSection";

export function AppearancePanel({
  initial,
}: {
  initial: SiteAdminData["appearance"];
}) {
  const [message, setMessage] = useState("");
  return (
    <>
      <AppearanceSection initial={initial} onMessage={setMessage} />
      {message ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          {message}
        </p>
      ) : null}
    </>
  );
}
