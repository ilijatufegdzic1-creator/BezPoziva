import type { ReactNode } from "react";

export function AdminPageFrame({
  title,
  subtitle,
  actions,
  children,
  wide = false,
  withMobileChrome = true,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  withMobileChrome?: boolean;
}) {
  return (
    <main
      className={`mx-auto w-full min-w-0 px-0 py-2 sm:py-4 lg:mx-0 lg:py-0 ${
        withMobileChrome
          ? "pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0"
          : ""
      } ${wide ? "max-w-6xl" : "max-w-5xl"}`}
    >
      <div className="min-w-0 lg:rounded-3xl lg:border lg:border-accent-muted/30 lg:bg-surface lg:p-8">
        {title || subtitle || actions ? (
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              {title ? (
                <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
              ) : null}
              {subtitle ? (
                <div className="mt-2 text-sm text-muted">{subtitle}</div>
              ) : null}
            </div>
            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {actions}
              </div>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </main>
  );
}
