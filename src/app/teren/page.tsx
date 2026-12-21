import Link from "next/link";
import { listFieldWorkers } from "@/app/teren/actions/visits";
import { FieldLogin } from "@/components/site/FieldLogin";
import { DemoOwnerLinks } from "@/components/teren/DemoOwnerLinks";
import { Overview } from "@/components/teren/Overview";
import { getBusinessOverview } from "@/lib/business-data";
import { getFieldRole } from "@/lib/field-session";

export default async function TerenPage() {
  const role = await getFieldRole();
  if (!role) return <FieldLogin />;

  if (role === "owner") {
    return <Overview data={await getBusinessOverview()} />;
  }

  const workers = await listFieldWorkers();
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-12">
      <h1 className="font-display text-3xl font-bold">Teren</h1>
      <p className="mt-2 text-sm text-muted">Izaberite ko ide u obilazak.</p>
      <div className="mt-6 grid gap-3">
        {workers.map((worker) => (
          <Link
            key={worker.id}
            href={`/teren/${worker.id}`}
            className="rounded-2xl border border-accent-muted/30 bg-surface px-5 py-6 text-left font-display text-2xl font-bold text-background transition hover:border-accent"
          >
            {worker.name}
          </Link>
        ))}
      </div>

      <h2 className="mt-10 font-display text-xl font-bold">Demo saloni</h2>
      <p className="mt-1 mb-3 text-sm text-muted">
        Ulazite kao šef, bez lozinke. Izmene idu pravo na demo koji posetioci
        vide.
      </p>
      <DemoOwnerLinks />
    </main>
  );
}
