import { tellBrowserError } from "@/lib/browser-errors";

window.addEventListener("error", (event) =>
  tellBrowserError(event.error ?? event.message),
);
window.addEventListener("unhandledrejection", (event) =>
  tellBrowserError(event.reason),
);
