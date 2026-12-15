import { AgentsPanel } from "@/components/teren/AgentsPanel";
import { PageHeader } from "@/components/teren/ui";
import { todayInSalon } from "@/lib/booking";
import { formatEur } from "@/lib/business";
import { listAgents, listCommissions, listSalons } from "@/lib/business-data";
import { requireOwnerPage } from "@/lib/field-session";

export default async function AgentiPage() {
  await requireOwnerPage();
  const [agents, commissions, salons] = await Promise.all([
    listAgents(),
    listCommissions(),
    listSalons(),
  ]);
  const owed = agents.reduce((sum, agent) => sum + agent.owedEur, 0);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <PageHeader
        title="Agenti"
        lead={
          owed > 0
            ? `Ukupan dug agentima: ${formatEur(owed)}`
            : "Sve provizije su isplaćene."
        }
      />
      <div className="mt-6">
        <AgentsPanel
          agents={agents}
          commissions={commissions}
          salons={salons.map((salon) => ({
            id: salon.id,
            name: salon.name,
            agentId: salon.agentId,
          }))}
          today={todayInSalon()}
        />
      </div>
    </main>
  );
}
