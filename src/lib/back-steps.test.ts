import { describe, expect, it, vi } from "vitest";
import { createBackSteps } from "@/lib/back-steps";

/** A browser history of one page: entries, and `popstate` on every move. */
const fakeWindow = (states: unknown[] = [null]) => {
  const entries = [...states];
  let at = entries.length - 1;
  let onPop: (event: { state: unknown }) => void = () => {};
  const tasks: Array<() => void> = [];
  const history = {
    get state() {
      return entries[at];
    },
    pushState: (state: unknown) => {
      entries.splice(at + 1);
      entries.push(state);
      at += 1;
    },
    go: (delta = 0) => {
      tasks.push(() => {
        at += delta;
        onPop({ state: entries[at] });
      });
    },
  };
  const run = () => {
    while (tasks.length > 0) tasks.shift()?.();
  };
  return {
    win: {
      history,
      addEventListener: (_: string, listener: typeof onPop) => {
        onPop = listener;
      },
    } as unknown as Parameters<typeof createBackSteps>[0],
    defer: (task: () => void) => void tasks.push(task),
    run,
    go: (delta: number) => {
      history.go(delta);
      run();
    },
    depth: () => at,
    history,
  };
};

const setup = (states?: unknown[]) => {
  const page = fakeWindow(states);
  const steps = createBackSteps(page.win, page.defer);
  const open = (name: string, log: string[]) => {
    const close: () => void = steps.open({
      onBack: () => {
        log.push(name);
        close();
      },
    });
    page.run();
    return close;
  };
  page.run();
  return { page, steps, open };
};

describe("back steps", () => {
  it("closes one layer per press, the last opened first", () => {
    const { page, open } = setup();
    const log: string[] = [];
    open("booking", log);
    open("days", log);
    open("form", log);
    expect(page.depth()).toBe(3);
    page.go(-1);
    expect(log).toEqual(["form"]);
    page.go(-1);
    page.go(-1);
    expect(log).toEqual(["form", "days", "booking"]);
    expect(page.depth()).toBe(0);
  });

  it("takes the entry away when a layer closes from the page", () => {
    const { page, open } = setup();
    const log: string[] = [];
    open("booking", log);
    const closeDays = open("days", log);
    closeDays();
    page.run();
    expect(page.depth()).toBe(1);
    expect(log).toEqual([]);
    page.go(-1);
    expect(log).toEqual(["booking"]);
  });

  it("drops several layers at once after a finished booking", () => {
    const { page, open } = setup();
    const log: string[] = [];
    open("booking", log);
    const closers = [open("days", log), open("form", log), open("modal", log)];
    for (const close of closers) close();
    page.run();
    expect(page.depth()).toBe(1);
    expect(log).toEqual([]);
  });

  it("keeps a layer that refused to close", () => {
    const { page, steps } = setup();
    const onBack = vi.fn();
    steps.open({ onBack });
    page.run();
    page.go(-1);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(page.depth()).toBe(1);
  });

  it("clears entries left behind by a reload", () => {
    const left = { bezpozivaLevel: 2 };
    const { page } = setup([null, { bezpozivaLevel: 1 }, left]);
    expect(page.depth()).toBe(0);
  });

  it("does not go back once a link has led away", () => {
    const { page, open } = setup();
    const close = open("booking", []);
    page.history.pushState({ other: true });
    close();
    page.run();
    expect(page.depth()).toBe(2);
  });

  it("returns from an empty entry reached by the forward button", () => {
    const { page, open } = setup();
    const log: string[] = [];
    open("booking", log);
    page.go(-1);
    page.go(1);
    expect(page.depth()).toBe(0);
    expect(log).toEqual(["booking"]);
  });
});
