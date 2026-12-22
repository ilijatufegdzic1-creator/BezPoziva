/** Where our own entries in the browser history keep their depth. */
const LEVEL_KEY = "bezpozivaLevel";

export type BackLayer = {
  /** Closes the layer; may do nothing when it cannot be closed right now. */
  onBack: () => void;
};

type BackWindow = Pick<Window, "addEventListener"> & {
  history: Pick<History, "state" | "pushState" | "go">;
};

const levelOf = (state: unknown) => {
  const level = (state as Record<string, unknown> | null)?.[LEVEL_KEY];
  return typeof level === "number" && level > 0 ? level : 0;
};

/**
 * Makes the phone's back button close what is open on a page (a booking
 * step, a window) before it leaves the page. Every open layer has one entry
 * in the browser history: opening one adds an entry, closing one by a button
 * on the page takes it away, and the back button closes the top one.
 *
 * `defer` runs a task after the layers of the same render have settled.
 */
export const createBackSteps = (
  win: BackWindow,
  defer: (task: () => void) => void = (task) => void setTimeout(task, 0),
) => {
  const layers: BackLayer[] = [];
  // Entries left by a reload mid-booking: nothing is open, so they go.
  let level = levelOf(win.history.state);
  let travelling = false;
  let queued = false;

  const settle = () => {
    queued = false;
    if (travelling) return;
    // The visitor has left through a link: the entry on top is not ours, and
    // going back now would undo that.
    if (levelOf(win.history.state) !== level) {
      level = levelOf(win.history.state);
      if (layers.length === 0) return;
    }
    if (layers.length < level) {
      travelling = true;
      win.history.go(layers.length - level);
      return;
    }
    while (level < layers.length) {
      level += 1;
      win.history.pushState({ [LEVEL_KEY]: level }, "");
    }
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    defer(settle);
  };

  win.addEventListener("popstate", (event) => {
    const next = levelOf((event as PopStateEvent).state);
    const wentBack = next < level;
    level = next;
    if (travelling) {
      travelling = false;
    } else if (wentBack) {
      layers.at(-1)?.onBack();
    }
    // A layer that stayed open gets its entry back; one that „forward“ found
    // empty is left again.
    queue();
  });

  if (level > 0) queue();

  return {
    /** Registers an open layer; the returned function takes it away. */
    open: (layer: BackLayer) => {
      layers.push(layer);
      queue();
      return () => {
        const index = layers.indexOf(layer);
        if (index >= 0) layers.splice(index, 1);
        queue();
      };
    },
  };
};
