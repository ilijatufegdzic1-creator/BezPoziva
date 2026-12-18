import { normalizePhone } from "@/lib/booking";

export const CLIENTS_PATH = "/admin/klijenti";

const HEX_SEGMENT_RE = /^x((?:[0-9a-f]{2})+)$/;

/**
 * Address of one client's card. Clients are keyed by phone: almost always
 * digits only, which go into the address as they are. A phone written without
 * a single digit is kept as typed and may hold anything ("+", spaces, "/"),
 * so it travels as "x" plus the hex of its bytes and never needs escaping.
 */
export const clientCardPath = (phoneKey: string) => {
  if (/^\d+$/.test(phoneKey)) return `${CLIENTS_PATH}/${phoneKey}`;
  const hex = Array.from(new TextEncoder().encode(phoneKey), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${CLIENTS_PATH}/x${hex}`;
};

/**
 * The phone key behind a card address. Also accepts a phone typed or pasted
 * into the address by hand ("+381 64 123 45 67", escaped or not) and brings
 * it to the same key the list uses.
 */
export const clientKeyFromSegment = (segment: string) => {
  if (/^\d+$/.test(segment)) return normalizePhone(segment);
  const hex = HEX_SEGMENT_RE.exec(segment)?.[1];
  if (hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    }
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim();
    } catch {
      return "";
    }
  }
  let typed = segment;
  try {
    typed = decodeURIComponent(segment);
  } catch {
    // Not escaped, or escaped badly: use it as it came.
  }
  return normalizePhone(typed) || typed.trim();
};
