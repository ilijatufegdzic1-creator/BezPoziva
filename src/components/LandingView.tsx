type LandingViewProps = {
  onReserve: () => void;
};

export function LandingView({ onReserve }: LandingViewProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top,#2a2210_0%,#0f0f10_50%)] text-[#f5efe3]">
      <main className="mx-auto flex h-full w-full max-w-lg flex-col items-center justify-between px-6 py-10">
        <div className="pt-4 text-center">
          <p className="font-display text-xs tracking-[0.35em] text-[#d7b867]">SALON</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-wide md:text-5xl">
            Milisic
          </h1>
        </div>

        <div className="relative my-6 w-full flex-1 overflow-hidden rounded-3xl border border-[#a88432]/25 bg-[#161618]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hero.svg"
            alt="Salon Milisic"
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f0f10]/80 via-transparent to-transparent" />
        </div>

        <button
          type="button"
          onClick={onReserve}
          className="mb-2 w-full rounded-full bg-[#d7b867] px-6 py-4 font-display text-lg font-medium text-[#141416] transition hover:bg-[#ebcb77]"
        >
          Rezervisi
        </button>
      </main>
    </div>
  );
}
