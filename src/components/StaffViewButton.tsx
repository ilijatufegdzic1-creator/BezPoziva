"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { openStaffPreview } from "@/app/admin/actions/staff-preview";
import { ButtonSpinner } from "@/components/BusyButton";
import { ADMIN_STAFF_VIEW_LABEL } from "@/lib/admin-nav";

/** „Kako zaposleni vidi“: opens /tim the way an employee of the salon has it. */
export function StaffViewButton({ className }: { className: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const open = () => {
    if (pending) return;
    setError("");
    startTransition(async () => {
      const result = await openStaffPreview().catch(() => null);
      if (result?.ok) router.push("/tim");
      else setError(result?.error ?? "Prikaz nije otvoren. Pokušajte ponovo.");
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-busy={pending}
        className={className}
      >
        {/* The label keeps its place, so the button does not change size. */}
        <span className="inline-grid place-items-center">
          <span
            className={`col-start-1 row-start-1 ${pending ? "invisible" : ""}`}
          >
            {ADMIN_STAFF_VIEW_LABEL}
          </span>
          {pending ? (
            <span className="col-start-1 row-start-1 flex">
              <ButtonSpinner />
            </span>
          ) : null}
        </span>
      </button>
      {error ? (
        <p role="alert" className="col-span-full text-sm text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}
