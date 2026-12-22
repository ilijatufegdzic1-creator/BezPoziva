import { expect, it, vi } from "vitest";
import {
  onReturn,
  RETURN_REFRESH_MS,
  VISIBLE_REFRESH_MS,
} from "@/lib/on-return";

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

it("refreshes every minute in sight, but not while something is being typed", () => {
  vi.useFakeTimers();
  try {
    const page = Object.assign(new EventTarget(), {
      visibilityState: "visible" as DocumentVisibilityState,
    });
    let busy = false;
    const refresh = vi.fn();
    const stop = onReturn(
      page as unknown as Document,
      refresh,
      Date.now,
      () => busy,
    );
    vi.advanceTimersByTime(VISIBLE_REFRESH_MS * 2);
    expect(refresh).toHaveBeenCalledTimes(2);

    busy = true;
    vi.advanceTimersByTime(VISIBLE_REFRESH_MS * 3);
    expect(refresh).toHaveBeenCalledTimes(2);
    busy = false;
    vi.advanceTimersByTime(VISIBLE_REFRESH_MS / 4);
    expect(refresh).toHaveBeenCalledTimes(3);

    page.visibilityState = "hidden";
    vi.advanceTimersByTime(VISIBLE_REFRESH_MS * 3);
    expect(refresh).toHaveBeenCalledTimes(3);

    page.visibilityState = "visible";
    stop();
    vi.advanceTimersByTime(VISIBLE_REFRESH_MS * 3);
    expect(refresh).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});
