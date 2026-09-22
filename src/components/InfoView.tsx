import type { BusinessHours, Service } from "@/lib/booking";

type InfoViewProps = {
  businessHours: BusinessHours[];
  services: Service[];
  bookingOpen: boolean;
  onReserve: () => void;
  onBack: () => void;
};

export function InfoView({
  businessHours,
  services,
  onReserve,
  onBack,
}: InfoViewProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top_right,#2a2210_0%,#0f0f10_45%)] text-[#f5efe3]">
      <main className="mx-auto flex h-full w-full max-w-lg flex-col px-6 py-8">
        <header className="mb-6 flex shrink-0 items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-[#a88432]/40 px-3 py-1.5 text-sm text-[#b7b0a1] transition hover:border-[#d7b867] hover:text-[#d7b867]"
          >
            Nazad
          </button>
          <p className="font-display text-sm tracking-[0.25em] text-[#d7b867]">SALON MILISIC</p>
          <span className="w-16" />
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
          <section className="rounded-3xl border border-[#a88432]/30 bg-[#161618] p-5">
            <h2 className="text-xl font-semibold">Radno vreme</h2>
            <ul className="mt-3 space-y-2">
              {businessHours.map((item) => (
                <li
                  key={item.day}
                  className="flex items-center justify-between text-sm text-[#b7b0a1]"
                >
                  <span>{item.label}</span>
                  <span className={item.enabled ? "text-[#f5efe3]" : "text-[#8f8a7f]"}>
                    {item.enabled ? `${item.start} - ${item.end}` : "Neradno"}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#a88432]/30 bg-[#161618] p-4">
            <h2 className="text-base font-semibold">Cene i trajanje</h2>
            <div className="mt-2 space-y-1.5">
              {services.map((item) => (
                <article
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#a88432]/20 bg-[#111113] px-3 py-2"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium">{item.name}</h3>
                    <p className="text-xs text-[#b7b0a1]">{item.duration} min</p>
                  </div>
                  <p className="shrink-0 text-sm text-[#d7b867]">{item.price}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        <button
          type="button"
          onClick={onReserve}
          className="mt-4 shrink-0 rounded-full bg-[#d7b867] px-6 py-4 font-display text-lg font-medium text-[#141416] transition hover:bg-[#ebcb77]"
        >
          Rezervisi
        </button>
      </main>
    </div>
  );
}
