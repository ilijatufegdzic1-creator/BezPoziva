import {
  NewSalonForm,
  type NewSalonPrefill,
} from "@/components/teren/NewSalonForm";
import { PageHeader } from "@/components/teren/ui";
import { listAgents } from "@/lib/business-data";
import { requireOwnerPage } from "@/lib/field-session";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkspaceId } from "@/lib/tenant-host";

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

const EMPTY: NewSalonPrefill = {
  name: "",
  agentId: "",
  plan: null,
  contactName: "",
  contactPhone: "",
  sourceVisitId: null,
  sourceLeadId: null,
  sourceLabel: "",
};

/** A salon made from an agent's visit or from a site enquiry starts filled in. */
const loadPrefill = async (
  visitId: string,
  leadId: string,
): Promise<NewSalonPrefill> => {
  const supabase = createAdminClient();
  if (isWorkspaceId(visitId)) {
    const { data, error } = await supabase
      .from("field_visits")
      .select("id, salon_name, worker_id, plan, location_label")
      .eq("id", visitId)
      .maybeSingle();
    if (error) reportError("[teren] new salon prefill", error);
    if (data) {
      return {
        ...EMPTY,
        name: String(data.salon_name ?? ""),
        agentId: String(data.worker_id ?? ""),
        plan:
          data.plan === "monthly" || data.plan === "yearly" ? data.plan : null,
        sourceVisitId: data.id as string,
        sourceLabel: `Iz obilaska: ${String(data.salon_name ?? "")}, ${String(data.location_label ?? "")}`,
      };
    }
  }
  if (isWorkspaceId(leadId)) {
    const { data, error } = await supabase
      .from("leads")
      .select("id, name, salon, phone")
      .eq("id", leadId)
      .maybeSingle();
    if (error) reportError("[teren] new salon prefill", error);
    if (data) {
      return {
        ...EMPTY,
        name: String(data.salon ?? ""),
        contactName: String(data.name ?? ""),
        contactPhone: String(data.phone ?? ""),
        sourceLeadId: data.id as string,
        sourceLabel: `Iz upita: ${String(data.name ?? "")}, ${String(data.phone ?? "")}`,
      };
    }
  }
  return EMPTY;
};

export default async function NoviSalonPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireOwnerPage();
  const params = await searchParams;
  const [agents, prefill] = await Promise.all([
    listAgents(),
    loadPrefill(first(params.obilazak), first(params.upit)),
  ]);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
      <PageHeader
        title="Novi salon"
        lead="Sajt radi čim sačuvate. Usluge i zaposlene posle unosite u adminu salona."
      />
      <div className="mt-6">
        <NewSalonForm
          agents={agents
            .filter((agent) => agent.active || agent.id === prefill.agentId)
            .map((agent) => ({ id: agent.id, name: agent.name }))}
          prefill={prefill}
        />
      </div>
    </main>
  );
}
