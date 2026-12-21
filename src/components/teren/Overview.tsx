import Link from "next/link";
import { formatEur } from "@/lib/business";
import type { AttentionItem, BusinessOverview } from "@/lib/business-data";
import { DemoOwnerLinks } from "@/components/teren/DemoOwnerLinks";
import {
  Badge,
  Empty,
  PageHeader,
  Panel,
  Stat,
  type Tone,
  primaryButtonClass,
} from "@/components/teren/ui";

const KIND: Record<AttentionItem["kind"], { label: string; tone: Tone }> = {
  overdue: { label: "Kasni", tone: "bad" },
  expiring: { label: "Ističe", tone: "warn" },
  no_site: { label: "Napravi sajt", tone: "warn" },
  lead: { label: "Upit", tone: "good" },
  no_telegram: { label: "Telegram", tone: "plain" },
  quiet: { label: "Tiho", tone: "plain" },
  domain: { label: "Domen", tone: "warn" },
};

export function Overview({ data }: { data: BusinessOverview }) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <PageHeader
        title="Pregled"
        lead="Gde biznis stoji danas i šta čeka na Vas."
        action={
          <Link href="/teren/saloni/novi" className={primaryButtonClass}>
            Novi salon
          </Link>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat
          label="Aktivni saloni"
          value={String(data.activeSalons)}
          hint={
            data.pausedSalons > 0 ? `Pauzirano: ${data.pausedSalons}` : undefined
          }
        />
        <Stat
          label="Mesečni prihod"
          value={formatEur(data.monthlyRevenueEur)}
          hint="Godišnje pretplate podeljene na 12"
        />
        <Stat
          label="Kasne sa uplatom"
          value={String(data.overdue)}
          tone={data.overdue > 0 ? "bad" : "plain"}
        />
        <Stat label="Ističe za 7 dana" value={String(data.expiringSoon)} />
        <Stat label="Novi upiti" value={String(data.newLeads)} />
        <Stat
          label="Dug agentima"
          value={formatEur(data.owedToAgentsEur)}
          tone={data.owedToAgentsEur > 0 ? "bad" : "plain"}
        />
      </div>

      <Panel title="Treba pažnja" className="mt-6">
        {data.attention.length === 0 ? (
          <Empty>Ništa ne čeka. Sve je plaćeno, povezano i odgovoreno.</Empty>
        ) : (
          <ul className="divide-y divide-foreground/10">
            {data.attention.map((item, index) => (
              <li key={`${item.kind}-${index}`}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 py-3 transition hover:text-accent"
                >
                  <span className="w-24 shrink-0">
                    <Badge tone={KIND[item.kind].tone}>
                      {KIND[item.kind].label}
                    </Badge>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {item.title}
                    </span>
                    <span className="block truncate text-sm text-muted">
                      {item.detail}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Demo saloni" className="mt-6">
        <p className="mb-3 text-sm text-muted">
          Ulazite kao šef, bez lozinke: izmene idu pravo na demo koji
          posetioci vide.
        </p>
        <DemoOwnerLinks />
      </Panel>
    </main>
  );
}
