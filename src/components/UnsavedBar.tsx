import type { ReactNode } from "react";

/**
 * The bar that says changes on the page are not saved yet, with the buttons
 * that save or drop them. It stays in view above the phone's bottom bar while
 * the page scrolls. An error takes the message's place.
 */
export function UnsavedBar({
  message,
  error = "",
  children,
}: {
  message: string;
  error?: string;
  /** The buttons, at the right. */
  children?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-40 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-accent-muted/40 bg-surface px-4 py-3 shadow-lg lg:bottom-4"
    >
      <p className="flex min-w-0 items-center gap-2.5 text-sm">
        <span
          aria-hidden
          className={`size-2 shrink-0 rounded-full ${error ? "bg-danger" : "bg-accent"}`}
        />
        <span className={error ? "text-danger" : ""}>{error || message}</span>
      </p>
      {children ? (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export const unsavedBarGhostButton =
  "rounded-full border border-accent-muted/40 px-4 py-2 text-sm transition hover:bg-accent-muted/20";

export const unsavedBarPrimaryButton =
  "rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover";
