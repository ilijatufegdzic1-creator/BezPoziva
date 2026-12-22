import { mapsUrl } from "@/lib/maps";
import { instagramName } from "@/lib/salon-links";

type SalonContactInfoProps = {
  contactPhone?: string;
  address?: string;
  salonName?: string;
  instagramUrl?: string;
  className?: string;
};

export function SalonContactInfo({
  contactPhone = "",
  address = "",
  salonName = "",
  instagramUrl = "",
  className = "space-y-2 px-1 py-1 text-sm",
}: SalonContactInfoProps) {
  const phone = contactPhone.trim();
  const place = address.trim();
  if (!phone && !place && !instagramUrl) return null;

  return (
    <section className={className}>
      {phone ? (
        <p className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0 text-accent-text"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6.6 4.8h2.1c.4 0 .8.3.9.7l.7 2.4c.1.4 0 .8-.3 1.1L8.6 11.3a12.5 12.5 0 0 0 4.1 4.1l2.3-1.4c.3-.2.7-.3 1.1-.2l2.4.7c.4.1.7.5.7.9v2.1c0 .6-.5 1.1-1.1 1.1C10.8 18.6 5.4 13.2 5.4 6c0-.6.5-1.2 1.2-1.2Z"
            />
          </svg>
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            className="text-accent-text underline-offset-2 hover:underline"
          >
            {phone}
          </a>
        </p>
      ) : null}
      {place ? (
        <p className="flex items-start gap-2.5">
          <svg
            viewBox="0 0 24 24"
            className="mt-0.5 h-4 w-4 shrink-0 text-accent-text"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 21s6.5-5.2 6.5-10.2A6.5 6.5 0 0 0 5.5 10.8C5.5 15.8 12 21 12 21Z"
            />
            <circle cx="12" cy="10.8" r="2.1" />
          </svg>
          <a
            href={mapsUrl(place, salonName)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${place}, otvori na mapi`}
            className="text-accent-text underline-offset-2 hover:underline"
          >
            {place}
          </a>
        </p>
      ) : null}
      {instagramUrl ? (
        <p className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0 text-accent-text"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <rect x="4" y="4" width="16" height="16" rx="4.5" />
            <circle cx="12" cy="12" r="3.6" />
            <path strokeLinecap="round" d="M16.6 7.4h.01" />
          </svg>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram: ${instagramName(instagramUrl)}`}
            className="text-accent-text underline-offset-2 hover:underline"
          >
            {instagramName(instagramUrl)}
          </a>
        </p>
      ) : null}
    </section>
  );
}
