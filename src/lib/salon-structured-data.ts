import {
  type BusinessHours,
  type Service,
  amountNumber,
  parsePrice,
} from "@/lib/booking";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** The stretches a day is open for: two when it has a pause in the middle. */
const openStretches = (hours: BusinessHours) => {
  const { start, end, breakStart, breakEnd } = hours;
  return breakStart && breakEnd && breakStart > start && breakEnd < end
    ? [
        [start, breakStart],
        [breakEnd, end],
      ]
    : [[start, end]];
};

const offerFor = (service: Service) => {
  const { amount, currency } = parsePrice(service.price);
  // „Po dogovoru“ and the like name no price, so none is claimed.
  const price = /^[\d.,\s]+$/.test(amount) ? amountNumber(amount) : 0;
  return {
    "@type": "Offer",
    itemOffered: { "@type": "Service", name: service.name },
    ...(price > 0 ? { price, priceCurrency: currency } : {}),
  };
};

/** What search engines read on a salon's site: where, when, what and how much. */
export const salonStructuredData = (salon: {
  url: string;
  name: string;
  phone: string;
  address: string;
  imageUrl: string;
  hours: BusinessHours[];
  services: Service[];
  /** Its profiles elsewhere, such as Instagram. */
  profiles?: string[];
}) => {
  const url = salon.url.replace(/\/+$/, "");
  const open = salon.hours.filter(
    (item) => item.enabled && DAYS[item.day] && item.start < item.end,
  );
  return {
    "@context": "https://schema.org",
    "@type": "HealthAndBeautyBusiness",
    "@id": `${url}/#salon`,
    name: salon.name,
    url: `${url}/`,
    ...(salon.imageUrl
      ? { image: new URL(salon.imageUrl, `${url}/`).toString() }
      : {}),
    ...(salon.phone ? { telephone: salon.phone } : {}),
    ...(salon.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: salon.address,
            addressCountry: "RS",
          },
        }
      : {}),
    ...(open.length > 0
      ? {
          openingHoursSpecification: open.flatMap((item) =>
            openStretches(item).map(([opens, closes]) => ({
              "@type": "OpeningHoursSpecification",
              dayOfWeek: DAYS[item.day],
              opens,
              closes,
            })),
          ),
        }
      : {}),
    ...(salon.services.length > 0
      ? { makesOffer: salon.services.map(offerFor) }
      : {}),
    ...(salon.profiles?.length ? { sameAs: salon.profiles } : {}),
    potentialAction: {
      "@type": "ReserveAction",
      target: `${url}/?rezervisi=1`,
    },
  };
};
