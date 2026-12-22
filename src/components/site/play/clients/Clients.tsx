import { agoLabel, plural } from "@/app/admin/klijenti/client-text";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./clients.module.css";

const LABEL =
  "Primer: u listi klijenata dodirnete ime i otvori se kartica: 8 rezervacija, 8 dolazaka, nijedan nedolazak, kada je klijentkinja bila poslednji put, Vaša beleška i raniji termini.";

const CLIENTS = [
  { name: "Milica Vasić", visits: 8, days: 12, stamps: "" },
  { name: "Tamara Vuković", visits: 6, days: 5, stamps: "Pečati 6/10" },
  { name: "Hana Babić", visits: 3, days: 20, stamps: "" },
];
const [OPENED] = CLIENTS;

const STATS = [
  [OPENED.visits, plural(OPENED.visits, "rezervacija", "rezervacije", "rezervacija")],
  [OPENED.visits, plural(OPENED.visits, "dolazak", "dolaska", "dolazaka")],
  [0, "nedolazaka"],
] as const;

/** A name in the list is tapped and the client's card opens over it. */
export function Clients() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="relative h-[12.5rem] overflow-hidden">
          <div className={`site-anim absolute inset-0 grid grid-cols-1 grid-rows-3 gap-2 opacity-0 ${css.list}`}>
            {CLIENTS.map((client) => (
              <div
                key={client.name}
                className={`flex items-center justify-between gap-2 rounded-xl bg-on-accent px-3 ${
                  client === OPENED ? `site-anim relative ${css.row}` : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{client.name}</p>
                  <p className="mt-0.5 whitespace-nowrap text-xs text-muted">
                    {client.visits} {plural(client.visits, "dolazak", "dolaska", "dolazaka")} ·{" "}
                    {agoLabel(client.days)}
                  </p>
                </div>
                {client.stamps ? (
                  <span className="shrink-0 text-xs font-medium tabular-nums max-[350px]:hidden">{client.stamps}</span>
                ) : null}
                {client === OPENED ? (
                  <span
                    className={`site-anim absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-accent bg-accent/30 opacity-0 ${css.tap}`}
                  />
                ) : null}
              </div>
            ))}
          </div>

          <div className={`site-anim absolute inset-0 flex flex-col rounded-xl bg-on-accent px-3 py-2.5 ${css.card}`}>
            <p className="text-base font-semibold leading-5">{OPENED.name}</p>
            <div className="mt-2 flex justify-between gap-2">
              {STATS.map(([value, label]) => (
                <p key={label} className="text-xs text-muted">
                  <span className="block text-lg font-semibold leading-5 tabular-nums text-foreground">{value}</span>
                  {label}
                </p>
              ))}
            </div>
            <p className="mt-2 border-t border-accent-muted/30 pt-1.5 text-xs text-muted">
              Poslednji put {agoLabel(OPENED.days)}
            </p>
            <div className={`site-anim mt-auto rounded-lg bg-glow/70 px-2.5 py-1.5 text-xs ${css.note}`}>
              <p className="font-semibold">Beleška</p>
              <p>Voli svetle boje i kratke nokte.</p>
            </div>
            <p className="mt-auto whitespace-nowrap text-xs">10. dec · Manikir gel lak · Mila</p>
          </div>
        </div>
      </div>
    </MiniPlay>
  );
}
