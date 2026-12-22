/**
 * Opens the salon on a map: the app on a phone, the page elsewhere. The name
 * goes along so the salon itself is found, not only its street.
 */
export const mapsUrl = (address: string, salonName = "") => {
  const query = [salonName.trim(), address.trim()].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
};
