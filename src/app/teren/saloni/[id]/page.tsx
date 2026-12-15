import Link from "next/link";
import { notFound } from "next/navigation";
import { SalonCard } from "@/components/teren/SalonCard";
import { linkClass } from "@/components/teren/ui";
import { todayInSalon } from "@/lib/booking";
import { formatDateKey } from "@/lib/business";
import {
  getSalon,
  listAgents,
  listCommissions,
  listSalonPayments,
} from "@/lib/business-data";
import { requireOwnerPage } from "@/lib/field-session";
import { telegramConnectUrl } from "@/lib/telegram-bot";
import { isWorkspaceId } from "@/lib/tenant-host";

export default async function SalonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireOwnerPage();
  const { id } = await params;
  if (!isWorkspaceId(id)) notFound();

  const [salon, payments, commissions, agents] = await Promise.all([
    getSalon(id),
    listSalonPayments(id),
    listCommissions({ workspaceId: id }),
    listAgents(),
  ]);
  if (!salon) notFound();

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <Link href="/teren/saloni" className={`${linkClass} text-sm`}>
        ← Svi saloni
      </Link>
      <div className="mt-3">
        <SalonCard
          // A saved change re-reads the salon; the forms then start from it.
          key={`${salon.status}-${salon.paidUntil}-${payments.length}`}
          salon={salon}
          payments={payments}
          commissions={commissions}
          agents={agents
            .filter((agent) => agent.active || agent.id === salon.agentId)
            .map((agent) => ({ id: agent.id, name: agent.name }))}
          telegramUrl={await telegramConnectUrl(salon.telegramLinkCode)}
          today={todayInSalon()}
          lastBookingLabel={formatDateKey(salon.lastBookingAt?.slice(0, 10))}
        />
      </div>
    </main>
  );
}
