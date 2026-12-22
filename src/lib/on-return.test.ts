import { expect, it, vi } from "vitest";
import { onReturn, RETURN_REFRESH_MS } from "@/lib/on-return";

it("refreshes on coming back, not on leaving and not too often", () => {
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  let clock = 0;
  const refresh = vi.fn();
  const stop = onReturn(page as unknown as Document, refresh, () => clock);
  const turn = (state: DocumentVisibilityState) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };

  clock = 5_000;
  turn("hidden");
  turn("visible");
  expect(refresh).not.toHaveBeenCalled();

  clock = RETURN_REFRESH_MS + 1;
  turn("hidden");
  expect(refresh).not.toHaveBeenCalled();
  turn("visible");
  turn("visible");
  expect(refresh).toHaveBeenCalledTimes(1);

  clock *= 3;
  stop();
  turn("visible");
  expect(refresh).toHaveBeenCalledTimes(1);
});
