import Link from "next/link";
import {
  Badge,
  Empty,
  PageHeader,
  type Tone,
  primaryButtonClass,
} from "@/components/teren/ui";
import {
  DOMAIN_KIND_LABEL,
  PLAN_LABEL,
  STATUS_LABEL,
  type SalonStatus,
  formatDateKey,
  formatEur,
  plural,
} from "@/lib/business";
import { listAgents, listSalons, type Salon } from "@/lib/business-data";
import { requireOwnerPage } from "@/lib/field-session";

const statusTone: Record<SalonStatus, Tone> = {
  active: "good",
  paused: "warn",
  ended: "plain",
};

const paymentTone = (salon: Salon): Tone =>
  salon.paymentState === "overdue"
    ? "bad"
    : salon.paymentState === "soon"
      ? "warn"
      : "plain";

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

const filterHref = (status: string, agent: string) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (agent) params.set("agent", agent);
  const query = params.toString();
  return query ? `/teren/saloni?${query}` : "/teren/saloni";
};

function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-surface bg-surface text-background"
          : "border-foreground/20 text-foreground hover:border-accent hover:text-accent"
      }`}
    >
      {children}
    </Link>
  );
}

export default async function SaloniPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOwnerPage();
  const params = await searchParams;
  const status = first(params.status);
  const agent = first(params.agent);
  const [salons, agents] = await Promise.all([listSalons(), listAgents()]);

  const shown = salons.filter(
    (salon) =>
      (status
        ? salon.status === status
        : // Switched-off salons stay out of the way until asked for.
          salon.status !== "ended") && (!agent || salon.agentId === agent),
  );
  const agentsWithSalons = agents.filter((item) => item.salons > 0);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <PageHeader
        title="Saloni"
        lead={`${shown.length} ${plural(shown.length, "salon", "salona", "salona")}, ${formatEur(
          shown
            .filter((salon) => salon.status === "active")
            .reduce((sum, salon) => sum + salon.monthlyRevenueEur, 0),
        )} mesečno`}
        action={
          <Link href="/teren/saloni/novi" className={primaryButtonClass}>
            Novi salon
          </Link>
        }
      />

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        <Chip href={filterHref("", agent)} active={!status}>
          Svi
        </Chip>
        {(["active", "paused", "ended"] as const).map((value) => (
          <Chip
            key={value}
            href={filterHref(value, agent)}
            active={status === value}
          >
            {STATUS_LABEL[value]}
          </Chip>
        ))}
        {agentsWithSalons.length > 0 ? (
          <span className="mx-1 w-px shrink-0 bg-foreground/15" />
        ) : null}
        {agentsWithSalons.map((item) => (
          <Chip
            key={item.id}
            href={filterHref(status, agent === item.id ? "" : item.id)}
            active={agent === item.id}
          >
            {item.name}
          </Chip>
        ))}
      </div>

      <div className="mt-4 grid gap-3">
        {shown.length === 0 ? (
          <Empty>
            {salons.length === 0
              ? "Još nema salona. Prvi se pravi dugmetom „Novi salon”."
              : "Nema salona za ovaj filter."}
          </Empty>
        ) : (
          shown.map((salon) => (
            <Link
              key={salon.id}
              href={`/teren/saloni/${salon.id}`}
              className="grid gap-3 rounded-2xl border border-foreground/10 bg-white/55 p-4 transition hover:border-accent sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-display text-xl font-bold">
                    {salon.name}
                  </p>
                  <Badge tone={statusTone[salon.status]}>
                    {STATUS_LABEL[salon.status]}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-sm text-muted">
                  {salon.siteHost} · {DOMAIN_KIND_LABEL[salon.domainKind]}
                </p>
              </div>
              <div className="text-sm">
                <p className="font-semibold">
                  {salon.plan
                    ? `${PLAN_LABEL[salon.plan]}, ${formatEur(salon.priceEur)}`
                    : "Plan nije unet"}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-muted">
                  {salon.paidUntil
                    ? `Plaćeno do ${formatDateKey(salon.paidUntil)}`
                    : "Uplata nije uneta"}
                  {salon.paymentState === "overdue" ||
                  salon.paymentState === "soon" ? (
                    <Badge tone={paymentTone(salon)}>{salon.paymentLabel}</Badge>
                  ) : null}
                </p>
              </div>
              <div className="text-sm text-muted">
                <p>
                  <span className="font-semibold text-foreground">
                    {salon.bookings30d}
                  </span>{" "}
                  {plural(
                    salon.bookings30d,
                    "rezervacija",
                    "rezervacije",
                    "rezervacija",
                  )}{" "}
                  za 30 dana
                </p>
                <p className="mt-0.5">
                  {salon.agentName ? `Agent: ${salon.agentName}` : "Bez agenta"}
                  {salon.telegramChats === 0 ? " · Telegram nije povezan" : ""}
                </p>
              </div>
            </Link>
          ))
        )}
      </div>
    </main>
  );
}
