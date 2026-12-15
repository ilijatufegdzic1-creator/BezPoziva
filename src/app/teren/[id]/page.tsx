import { notFound, redirect } from "next/navigation";
import { getFieldWorkerPage } from "@/app/teren/actions/visits";
import { FieldVisitForm } from "@/components/site/FieldVisitForm";
import { getFieldRole } from "@/lib/field-session";

export default async function TerenWorkerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const role = await getFieldRole();
  if (role !== "worker") redirect("/teren");

  const { id } = await params;
  const page = await getFieldWorkerPage(id);
  if (!page) notFound();

  return (
    <FieldVisitForm
      workerId={page.worker.id}
      workerName={page.worker.name}
      visits={page.visits}
    />
  );
}
