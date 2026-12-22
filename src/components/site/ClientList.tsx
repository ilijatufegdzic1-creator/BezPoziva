import { agoLabel, plural } from "@/app/admin/klijenti/client-text";

/** Clients as the admin lists them; the program of the demo salon counts to ten. */
const GOAL = 10;
const CLIENTS = [
  { name: "Milica Vasić", days: 12, visits: 8, points: 8 },
  { name: "Tamara Vuković", days: 5, visits: 4, points: 4 },
  { name: "Hana Babić", days: 20, visits: 6, points: 6 },
  { name: "Lena Petrović", days: 1, visits: 3, points: 3 },
];

const LABEL =
  "Primer liste klijenata iz admina: uz svako ime piše kada je bio poslednji termin, koliko puta je klijent došao i koliko pečata ima.";

/**
 * The client list drawn for a narrow card, where a screenshot is too small to
 * read. It takes the height that is left and the card's edge cuts it off.
 */
export function ClientList({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label={LABEL}
      className={`relative min-h-56 grow overflow-hidden ${className ?? ""}`}
    >
      <div aria-hidden="true" className="absolute inset-x-5 top-0 space-y-2.5">
        {CLIENTS.map((client) => (
          <div key={client.name} className="rounded-2xl bg-glow/70 px-4 py-3">
            <p className="text-base font-semibold">{client.name}</p>
            <p className="mt-0.5 text-sm text-muted">Poslednji termin {agoLabel(client.days)}</p>
            <p className="text-sm text-muted">
              {client.visits} {plural(client.visits, "dolazak", "dolaska", "dolazaka")}
            </p>
            <p className="mt-1.5 flex items-center gap-2.5 text-xs tabular-nums">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-accent-muted/40">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${(client.points / GOAL) * 100}%` }}
                />
              </span>
              {client.points}/{GOAL}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
