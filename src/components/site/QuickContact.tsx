import { SiteButton } from "@/components/site/SiteButton";
import { contactLinks } from "@/lib/contact-links";
import { MARKETING_QUICK_CONTACT } from "@/lib/marketing";

const ViberIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
    <path
      d="M12 3.5c-4.7 0-8 2.7-8 7 0 2.3 1 4.2 2.7 5.5v3.2l3-1.8c.7.1 1.5.2 2.3.2 4.7 0 8-2.8 8-7.1s-3.3-7-8-7Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M9.6 8.3c.3 2.7 1.9 4.6 4.7 5.2"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
    <path
      d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M9 10.5h6M9 13.5h3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
    <path
      d="M6.5 3.5h2.7l1.3 4-2 1.3a11 11 0 0 0 6.7 6.7l1.3-2 4 1.3v2.7a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Message or call instead of filling in the form. Renders nothing until
 * NEXT_PUBLIC_CONTACT_PHONE is set, so there is never an empty placeholder.
 */
export function QuickContact({
  where,
  onDark = false,
  className,
}: {
  where: string;
  onDark?: boolean;
  className?: string;
}) {
  const links = contactLinks(process.env.NEXT_PUBLIC_CONTACT_PHONE);
  if (!links) return null;

  const variant = onDark ? "onDark" : "secondary";
  const event = MARKETING_QUICK_CONTACT.event;

  return (
    <div className={className}>
      <p className={`site-body font-semibold ${onDark ? "text-background" : ""}`}>
        {MARKETING_QUICK_CONTACT.title}
      </p>
      <div className={`mt-3 flex flex-wrap gap-3 ${onDark ? "justify-center" : ""}`}>
        <SiteButton href={links.viber} variant={variant} event={event} where={`Viber, ${where}`}>
          <ViberIcon />
          Viber
        </SiteButton>
        <SiteButton
          href={links.whatsapp}
          variant={variant}
          event={event}
          where={`WhatsApp, ${where}`}
        >
          <ChatIcon />
          WhatsApp
        </SiteButton>
        <SiteButton href={links.tel} variant={variant} event={event} where={`poziv, ${where}`}>
          <PhoneIcon />
          {links.display}
        </SiteButton>
      </div>
    </div>
  );
}
