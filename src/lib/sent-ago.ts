const sentAt = (createdAt: string | undefined) =>
  createdAt ? new Date(createdAt).getTime() : Number.NaN;

/** How long ago the client sent it: "upravo sada", "pre 12 min", "pre 3 dana". */
export const sentAgoLabel = (createdAt: string | undefined, nowMs: number) => {
  const at = sentAt(createdAt);
  if (Number.isNaN(at)) return "";
  const minutes = Math.floor((nowMs - at) / 60_000);
  if (minutes < 1) return "upravo sada";
  if (minutes < 60) return `pre ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `pre ${hours} h`;
  const days = Math.floor(hours / 24);
  return `pre ${days} ${days % 10 === 1 && days % 100 !== 11 ? "dan" : "dana"}`;
};

/** Sent within the last hour: marked, so it stands out among older ones. */
export const isFresh = (createdAt: string | undefined, nowMs: number | null) => {
  const at = sentAt(createdAt);
  return nowMs !== null && !Number.isNaN(at) && nowMs - at < 60 * 60_000;
};
