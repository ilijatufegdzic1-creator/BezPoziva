import { BusyButton } from "@/components/BusyButton";
import { PendingLink } from "@/components/PendingLink";

/** What the salon no longer offers, folded away, each with a way back. */
export function ArchivedList({
  title,
  items,
  hrefFor,
  onRestore,
}: {
  title: string;
  items: Array<{ id: string; name: string }>;
  hrefFor?: (id: string) => string;
  onRestore: (id: string) => Promise<void>;
}) {
  if (items.length === 0) return null;
  return (
    <details className="rounded-xl border border-accent-muted/25 bg-surface">
      <summary className="cursor-pointer px-4 py-3 text-sm text-muted">
        {title} ({items.length})
      </summary>
      <ul className="divide-y divide-accent-muted/15 border-t border-accent-muted/15">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
            {hrefFor ? (
              <PendingLink
                href={hrefFor(item.id)}
                className="min-w-0 flex-1 truncate underline-offset-4 hover:underline"
              >
                {item.name}
              </PendingLink>
            ) : (
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
            )}
            <BusyButton
              onClick={() => onRestore(item.id)}
              className="shrink-0 rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm transition hover:bg-accent-muted/20"
            >
              Vrati
            </BusyButton>
          </li>
        ))}
      </ul>
    </details>
  );
}
