import { keyedDigest } from "@/lib/signed-cookie";

/**
 * Tells one visitor of a salon's site from another for a single day, with
 * nothing kept on their device. It is a keyed hash of what every request
 * carries anyway; the day is part of it, so the same visitor gets a new one
 * tomorrow and visits cannot be tied together. Two people on one network
 * with the same browser count as one.
 */
export const dailyVisitorId = (input: {
  day: string;
  workspaceId: string;
  ip: string;
  userAgent: string;
}) => {
  const hex = keyedDigest(
    "site-visit",
    JSON.stringify([input.day, input.workspaceId, input.ip, input.userAgent]),
  );
  // The column is a uuid; version 8 is the one meant for custom contents.
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
};
