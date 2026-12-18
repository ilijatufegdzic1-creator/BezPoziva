"use client";

import { useState } from "react";
import { ClientReminderCard } from "@/components/ClientReminderCard";
import type { ClientReminder } from "@/lib/client-reminder";

export function ReminderSection({ initial }: { initial: ClientReminder }) {
  const [message, setMessage] = useState("");
  return (
    <div className="max-w-xl">
      <ClientReminderCard initial={initial} onMessage={setMessage} />
      {message ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
