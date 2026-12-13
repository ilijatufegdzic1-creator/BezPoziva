import type { MarketingIndustryId } from "@/lib/marketing";

const className = "h-6 w-6";

export function IndustryIcon({ id }: { id: MarketingIndustryId }) {
  switch (id) {
    case "scissors":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <circle cx="6" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="6" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M8 8.5 20 18M8 15.5 20 6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case "makeup":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M10 4.5c0-.8.9-1.5 2-1.5s2 .7 2 1.5V9h-4V4.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9 9h6v2H9z" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M9.5 11h5v8a1.5 1.5 0 0 1-1.5 1.5h-2A1.5 1.5 0 0 1 9.5 19v-8Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "sparkle":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M12 3.5 13.8 9l5.7 1.2L13.8 11.5 12 17l-1.8-5.5L4.5 10.2 10.2 9 12 3.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M18 15.5 18.8 18l2.7.6-2.7.6-.8 2.5-.8-2.5-2.7-.6 2.7-.6.8-2.5Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "hand":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M8 11V6.5a1.5 1.5 0 1 1 3 0V11M11 11V5.5a1.5 1.5 0 1 1 3 0V11M14 11V6.5a1.5 1.5 0 1 1 3 0V12c0 3.5-2 7-5 8.5-3-1.5-5-5-5-8.5V12"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case "drop":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M12 3.5c3.5 4.2 6.5 7.6 6.5 11a6.5 6.5 0 1 1-13 0c0-3.4 3-6.8 6.5-11Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "spa":
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M12 20c-4-3-6.5-6.2-6.5-9.2C5.5 7.5 8.2 5 12 3.5 15.8 5 18.5 7.5 18.5 10.8 18.5 13.8 16 17 12 20Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M12 20V3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
}
