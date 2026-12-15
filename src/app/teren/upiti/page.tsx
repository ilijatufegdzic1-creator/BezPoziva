import { LeadsList } from "@/components/teren/LeadsList";
import { PageHeader } from "@/components/teren/ui";
import { toDateKey } from "@/lib/booking";
import { formatDateKey, plural } from "@/lib/business";
import { listLeads } from "@/lib/business-data";
import { requireOwnerPage } from "@/lib/field-session";

export default async function UpitiPage() {
  await requireOwnerPage();
  const leads = await listLeads();
  const dateLabels: Record<string, string> = {};
  for (const lead of leads) {
    const created = new Date(lead.createdAt);
    dateLabels[lead.id] = Number.isNaN(created.getTime())
      ? ""
      : formatDateKey(toDateKey(created));
  }
  const fresh = leads.filter((lead) => lead.status === "new").length;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <PageHeader
        title="Upiti"
        lead={
          fresh > 0
            ? `${fresh} ${plural(fresh, "nov upit čeka", "nova upita čekaju", "novih upita čeka")} odgovor.`
            : "Poruke sa kontakt forme na sajtu."
        }
      />
      <div className="mt-6">
        <LeadsList leads={leads} dateLabels={dateLabels} />
      </div>
    </main>
  );
}
