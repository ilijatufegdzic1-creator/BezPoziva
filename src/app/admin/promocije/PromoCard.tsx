import { ServicePrice } from "@/components/ServicePrice";
import type { PromoRow } from "./promo-model";

/**
 * The promotion as one card: image, text, then a row per discounted service.
 * The overview shows the stored promotion with it and the editor's last step
 * shows the draft, so both always look the same.
 */
export function PromoCard({
  imageUrl,
  text,
  rows,
}: {
  imageUrl: string | null;
  text: string;
  rows: PromoRow[];
}) {
  const body = text.trim();
  const empty = !imageUrl && !body && rows.length === 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface">
      {imageUrl ? (
        <div className="flex justify-center border-b border-accent-muted/15 bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Slika promocije"
            className="block h-auto max-h-44 w-auto max-w-full object-contain sm:max-h-56"
          />
        </div>
      ) : null}
      <div className="grid gap-3 p-4">
        {empty ? (
          <p className="text-sm text-muted">
            Promocija je još prazna: nema ni usluga, ni slike, ni opisa.
          </p>
        ) : null}
        {body ? (
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
            {body}
          </p>
        ) : null}
        {rows.length > 0 ? (
          <ul className="grid gap-3">
            {rows.map((row, index) => (
              <li
                key={row.serviceId}
                className={`flex items-baseline justify-between gap-3 ${
                  body || index > 0
                    ? "border-t border-accent-muted/15 pt-3"
                    : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium">{row.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{row.daysLabel}</p>
                </div>
                <div className="shrink-0 text-right">
                  <ServicePrice
                    current={row.price}
                    original={row.original}
                    className="whitespace-nowrap font-semibold text-accent-text"
                    originalClassName="text-[13px] font-normal text-muted"
                  />
                  {row.discount ? (
                    <p className="mt-0.5 text-xs text-muted">{row.discount}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
