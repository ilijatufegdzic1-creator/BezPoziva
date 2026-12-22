import type { ClientSort, ClientSummary } from "@/app/admin/actions/clients";
import type { ClientLoyalty } from "@/lib/loyalty";

/**
 * The client list as it stood when a client's card was opened: the search,
 * the sort and everything loaded so far. Coming back from the card shows the
 * list where it was left instead of the first ten clients again.
 *
 * It lives in memory, in the browser only: it is written from a click and
 * never on the server, and a reload starts clean.
 */
export type ClientListSnapshot = {
  query: string;
  sort: ClientSort;
  list: ClientSummary[];
  more: boolean;
};

const MAX_AGE_MS = 10 * 60 * 1000;

let saved: (ClientListSnapshot & { at: number }) | null = null;

export const saveClientList = (snapshot: ClientListSnapshot) => {
  saved = { ...snapshot, at: Date.now() };
};

export const savedClientList = (): ClientListSnapshot | null =>
  saved && Date.now() - saved.at < MAX_AGE_MS ? saved : null;

export const forgetClientList = () => {
  saved = null;
};

/** An erased client must not be in the list the salon comes back to. */
export const dropSavedClient = (phone: string) => {
  if (!saved) return;
  saved = { ...saved, list: saved.list.filter((item) => item.phone !== phone) };
};

/** A reward used on the card must not come back as "ready" in the list. */
export const updateSavedClientLoyalty = (
  phone: string,
  loyalty: ClientLoyalty | null,
) => {
  if (!saved) return;
  saved = {
    ...saved,
    list: saved.list.map((item) =>
      item.phone === phone ? { ...item, loyalty } : item,
    ),
  };
};
