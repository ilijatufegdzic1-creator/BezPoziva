import {
  OFFER_ADMIN_BUTTON_LABEL,
  OFFER_PUBLIC_BUTTON_LABEL,
} from "@/lib/offer";

type OfferButtonProps = {
  onClick: () => void;
  variant?: "public" | "admin";
};

export function OfferButton({ onClick, variant = "public" }: OfferButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 rounded-full border border-accent-muted/40 px-3 py-2 text-center text-xs leading-tight text-muted transition hover:border-accent hover:text-accent-text"
    >
      {variant === "admin" ? OFFER_ADMIN_BUTTON_LABEL : OFFER_PUBLIC_BUTTON_LABEL}
    </button>
  );
}
