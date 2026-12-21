"use client";

import { useState } from "react";
import {
  setEmployeeService,
  updateEmployeeHours,
  type EmployeeHoursData,
} from "@/app/admin/actions/employees";
import { AccentSwitch } from "@/components/AccentSwitch";
import { HoursDayRows, useSavedHours } from "@/components/HoursDayRows";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { PendingLink } from "@/components/PendingLink";
import { TimeOffSection } from "@/components/TimeOffSection";
import {
  type BusinessHours,
  type Service,
  clampHoursToSalon,
  hasCategoryStep,
  servicesInCategory,
  uniqueCategories,
} from "@/lib/booking";

export function EmployeeHoursPage({
  employeeId,
  initial = null,
  loadError = "",
}: {
  employeeId: string;
  initial?: EmployeeHoursData | null;
  loadError?: string;
}) {
  const [name] = useState(initial?.name ?? "");
  const {
    hours,
    change: changeHours,
    error: hoursError,
  } = useSavedHours(initial?.hours ?? [], (next) =>
    updateEmployeeHours(employeeId, next),
  );
  const [salonHours] = useState<BusinessHours[]>(initial?.salonHours ?? []);
  const [services] = useState<Service[]>(initial?.services ?? []);
  const [serviceIds, setServiceIds] = useState<string[]>(
    initial?.serviceIds ?? [],
  );
  const [message, setMessage] = useState(loadError);
  const [missing] = useState(initial === null && !loadError);
  const loadFailed = initial == null && Boolean(loadError);

  const toggleService = async (serviceId: string, enabled: boolean) => {
    const previous = serviceIds;
    setServiceIds((current) =>
      enabled
        ? Array.from(new Set([...current, serviceId]))
        : current.filter((id) => id !== serviceId),
    );
    const result = await setEmployeeService(employeeId, serviceId, enabled);
    if (!result.ok) {
      setServiceIds(previous);
      setMessage(result.error);
      return;
    }
    setMessage("");
  };

  if (missing) {
    return (
      <AdminPageFrame title="Zaposleni">
        <p className="text-sm text-muted">Zaposleni nije pronađen.</p>
        <PendingLink
          href={`/admin/zaposleni/${employeeId}`}
          className="mt-4 inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
        >
          Nazad
        </PendingLink>
      </AdminPageFrame>
    );
  }

  return (
    <AdminPageFrame title={name || "Zaposleni"}>
      <PendingLink
        href={`/admin/zaposleni/${employeeId}`}
        className="mb-4 inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
      >
        Nazad
      </PendingLink>

      <div className="max-w-2xl">
        <div>
          <h2 className="mb-3 text-lg font-semibold">Radno vreme salona</h2>
          <div className="rounded-xl border bg-surface border-accent-muted/20 p-4">
            {loadFailed ? (
              <p className="text-sm text-danger">{message}</p>
            ) : salonHours.length === 0 ? (
              <AdminSkeleton rows={3} />
            ) : (
              <HoursSummaryList hours={salonHours} className="space-y-2" />
            )}
          </div>
        </div>

        <div className="mt-8">
          <h2 className="mb-1 text-lg font-semibold">Radno vreme zaposlenog</h2>
          <p className="mb-3 text-sm text-muted">
            Van radnog vremena salona niko ne prima termine, šta god ovde pisalo.
          </p>
          {loadFailed ? (
            <p className="text-sm text-danger">{message}</p>
          ) : hours.length > 0 ? (
            <>
              <HoursDayRows
                hours={hours}
                offLabel="Ne radi"
                pauseHint="Svakog radnog dana, pored pauze salona ako je ima. U pauzi niko ne može da zakaže kod ove osobe; termini koji su već upisani ostaju."
                onChange={(next) => void changeHours(next)}
              />
              {hoursError ? (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {hoursError}
                </p>
              ) : (
                <p className="mt-3 text-xs text-muted">
                  Svaka izmena se čuva odmah.
                </p>
              )}
            </>
          ) : (
            <AdminSkeleton rows={4} />
          )}
        </div>

        {initial ? (
          <div id="odmor" className="mt-10 scroll-mt-6">
            <h2 className="mb-1 text-lg font-semibold">Odmor</h2>
            <p className="mb-3 text-sm text-muted">
              Godišnji odmor, bolovanje, slobodan dan. Tih dana klijenti ne
              mogu da zakažu kod ove osobe; termini koji su već upisani ostaju.
            </p>
            <TimeOffSection
              employees={[
                {
                  id: initial.id,
                  name: initial.name,
                  hours: clampHoursToSalon(hours, salonHours),
                },
              ]}
              initial={initial.timeOff}
              closedDays={initial.closedDays}
              today={initial.today}
              onlyEmployeeId={initial.id}
            />
          </div>
        ) : null}

        <div id="usluge" className="mt-10 scroll-mt-6">
          <h2 className="mb-3 text-lg font-semibold">Usluge</h2>
          {services.length === 0 ? (
            <p className="rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm text-muted">
              Nema usluga.
            </p>
          ) : (
            <ServiceToggles
              services={services}
              serviceIds={serviceIds}
              onToggle={(id, enabled) => void toggleService(id, enabled)}
            />
          )}
        </div>

        {message ? (
          <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm">
            {message}
          </p>
        ) : null}
      </div>
    </AdminPageFrame>
  );
}

function ServiceRow({
  service,
  enabled,
  onToggle,
}: {
  service: Service;
  enabled: boolean;
  onToggle: (id: string, enabled: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition hover:bg-background/50">
      <div className="min-w-0">
        <p className="truncate text-sm text-foreground">{service.name}</p>
        <p className="text-xs text-muted">{service.duration} min</p>
      </div>
      <AccentSwitch
        checked={enabled}
        label={service.name}
        onChange={(next) => onToggle(service.id, next)}
      />
    </div>
  );
}

function ServiceToggles({
  services,
  serviceIds,
  onToggle,
}: {
  services: Service[];
  serviceIds: string[];
  onToggle: (id: string, enabled: boolean) => void;
}) {
  const showGroups = hasCategoryStep(services);
  const groups = showGroups ? uniqueCategories(services) : [""];

  return (
    <div className={showGroups ? "grid gap-4" : ""}>
      {groups.map((key) => {
        const items = showGroups
          ? servicesInCategory(services, key)
          : services;
        return (
          <div
            key={key || "all"}
            className="rounded-xl border bg-surface border-accent-muted/20 p-3"
          >
            {showGroups ? (
              <p className="mb-1 px-3 text-xs font-medium uppercase tracking-wide text-accent-text">
                {key}
              </p>
            ) : null}
            <div className="grid">
              {items.map((service) => (
                <ServiceRow
                  key={service.id}
                  service={service}
                  enabled={serviceIds.includes(service.id)}
                  onToggle={onToggle}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
