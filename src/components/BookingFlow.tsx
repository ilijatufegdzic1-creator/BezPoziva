"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  type Appointment,
  type BusinessHours,
  type Service,
  formatDayLabel,
  getAvailableSlots,
  getUpcomingDates,
  isWorkingDay,
  toDateTime,
} from "@/lib/booking";
import { AnimatedView } from "@/components/AnimatedView";
import { DetailsForm } from "@/components/DetailsForm";
import { FinalConfirmModal } from "@/components/FinalConfirmModal";
import { SlotConfirmModal } from "@/components/SlotConfirmModal";

type Step = "service" | "days" | "form" | "success";
type Direction = "forward" | "back";

type BookingFlowProps = {
  services: Service[];
  businessHours: BusinessHours[];
  appointments: Appointment[];
  onCreateAppointment: (appointment: Appointment) => void;
  onExit: () => void;
};

function StepShell({
  title,
  onBack,
  stepKey,
  direction,
  children,
}: {
  title: string;
  onBack: () => void;
  stepKey: string;
  direction: Direction;
  children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top_right,#2a2210_0%,#0f0f10_45%)] text-[#f5efe3]">
      <main className="mx-auto flex h-full w-full max-w-lg flex-col px-6 py-8">
        <header className="mb-6 flex shrink-0 items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-[#a88432]/40 px-3 py-1.5 text-sm text-[#b7b0a1] transition hover:border-[#d7b867] hover:text-[#d7b867]"
          >
            Nazad
          </button>
          <p className="font-display text-sm tracking-[0.25em] text-[#d7b867]">
            SALON MILISIC
          </p>
          <span className="w-16" />
        </header>

        <AnimatedView
          viewKey={stepKey}
          direction={direction}
          className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
        >
          <h2 className="mb-4 shrink-0 text-2xl font-semibold">{title}</h2>
          <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">{children}</div>
        </AnimatedView>
      </main>
    </div>
  );
}

export function BookingFlow({
  services,
  businessHours,
  appointments,
  onCreateAppointment,
  onExit,
}: BookingFlowProps) {
  const [step, setStep] = useState<Step>("service");
  const [direction, setDirection] = useState<Direction>("forward");
  const [serviceId, setServiceId] = useState("");
  const [dayCount, setDayCount] = useState(10);
  const [selectedDate, setSelectedDate] = useState("");
  const [pendingSlot, setPendingSlot] = useState("");
  const [confirmedSlot, setConfirmedSlot] = useState("");
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [formError, setFormError] = useState("");
  const [clientName, setClientName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  const selectedService = useMemo(
    () => services.find((item) => item.id === serviceId),
    [serviceId, services],
  );

  const visibleDays = useMemo(() => getUpcomingDates(dayCount), [dayCount]);

  const availableSlots = useMemo(
    () =>
      getAvailableSlots({
        service: selectedService,
        date: selectedDate,
        businessHours,
        appointments,
      }),
    [appointments, businessHours, selectedDate, selectedService],
  );

  const selectedDateLabel = selectedDate
    ? formatDayLabel(selectedDate).full
    : "";

  const goToStep = (next: Step, dir: Direction) => {
    setDirection(dir);
    setStep(next);
  };

  const goBack = () => {
    if (step === "service") {
      onExit();
      return;
    }
    if (step === "days") {
      goToStep("service", "back");
      return;
    }
    if (step === "form") {
      setShowFinalModal(false);
      setFormError("");
      goToStep("days", "back");
      return;
    }
    if (step === "success") {
      onExit();
    }
  };

  const selectService = (id: string) => {
    setServiceId(id);
    setSelectedDate("");
    setPendingSlot("");
    setConfirmedSlot("");
    setDayCount(10);
    setFormError("");
    goToStep("days", "forward");
  };

  const selectDay = (dateKey: string) => {
    setSelectedDate(dateKey);
    setPendingSlot("");
    setConfirmedSlot("");
    setFormError("");
  };

  const selectSlot = (slot: string) => {
    setPendingSlot(slot);
    setShowSlotModal(true);
  };

  const confirmSlot = () => {
    setConfirmedSlot(pendingSlot);
    setShowSlotModal(false);
    goToStep("form", "forward");
  };

  const cancelSlotModal = () => {
    setPendingSlot("");
    setShowSlotModal(false);
  };

  const openFinalModal = () => {
    if (!clientName.trim() || !phone.trim() || !email.trim()) {
      setFormError("Popuni ime, telefon i email.");
      return;
    }
    setFormError("");
    setShowFinalModal(true);
  };

  const submitAppointment = () => {
    if (!selectedService || !selectedDate || !confirmedSlot) return;

    const start = toDateTime(selectedDate, confirmedSlot);
    const end = new Date(
      start.getTime() + selectedService.duration * 60 * 1000,
    );

    onCreateAppointment({
      id: crypto.randomUUID(),
      clientName: clientName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      serviceId: selectedService.id,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      note: note.trim(),
      status: "pending",
    });

    setShowFinalModal(false);
    setClientName("");
    setPhone("");
    setEmail("");
    setNote("");
    goToStep("success", "forward");
  };

  const modals = (
    <>
      {showSlotModal && selectedService && pendingSlot ? (
        <SlotConfirmModal
          serviceName={selectedService.name}
          dateLabel={selectedDateLabel}
          slot={pendingSlot}
          onConfirm={confirmSlot}
          onCancel={cancelSlotModal}
        />
      ) : null}

      {showFinalModal && selectedService && confirmedSlot ? (
        <FinalConfirmModal
          serviceName={selectedService.name}
          dateLabel={selectedDateLabel}
          slot={confirmedSlot}
          clientName={clientName}
          phone={phone}
          email={email}
          onConfirm={submitAppointment}
          onCancel={() => setShowFinalModal(false)}
        />
      ) : null}
    </>
  );

  if (step === "service") {
    return (
      <>
        <StepShell
          title="Izaberi uslugu"
          onBack={goBack}
          stepKey="service"
          direction={direction}
        >
          <div className="flex flex-col gap-3">
            {services.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => selectService(item.id)}
                className="rounded-full bg-[#d7b867] px-6 py-4 text-left font-medium text-[#141416] transition hover:bg-[#ebcb77]"
              >
                <p className="text-lg">{item.name}</p>
                <p className="mt-1 text-sm text-[#141416]/75">
                  {item.duration} min · {item.price}
                </p>
              </button>
            ))}
          </div>
        </StepShell>
        {modals}
      </>
    );
  }

  if (step === "days") {
    return (
      <>
        <StepShell
          title="Izaberi dan"
          onBack={goBack}
          stepKey="days"
          direction={direction}
        >
          {selectedService ? (
            <p className="mb-3 shrink-0 text-sm text-[#b7b0a1]">
              {selectedService.name}
            </p>
          ) : null}

          <div className="w-full min-w-0 shrink-0">
            <div className="-mx-1 flex w-full min-w-0 snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
              {visibleDays.map((dateKey) => {
                const label = formatDayLabel(dateKey);
                const working = isWorkingDay(dateKey, businessHours);
                const selected = selectedDate === dateKey;

                return (
                  <button
                    type="button"
                    key={dateKey}
                    disabled={!working}
                    onClick={() => selectDay(dateKey)}
                    className={`snap-start w-[4.75rem] shrink-0 rounded-2xl border px-3 py-3 text-center transition ${
                      selected
                        ? "border-[#d7b867] bg-[#d7b867] text-[#141416]"
                        : working
                          ? "border-[#a88432]/30 bg-[#161618] hover:border-[#d7b867]"
                          : "cursor-not-allowed border-[#3a3a3a] bg-[#101012] text-[#6f6a60] opacity-60"
                    }`}
                  >
                    <p className="text-xs uppercase tracking-wide">{label.short}</p>
                    <p className="mt-1 text-lg font-semibold">{label.day}</p>
                    <p className="text-xs">{label.month}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setDayCount((count) => count + 5)}
              className="mt-3 w-full rounded-full border border-[#a88432]/30 px-4 py-3 text-sm transition hover:border-[#d7b867]"
            >
              Prikazi jos
            </button>
          </div>

          {selectedDate ? (
            <div
              key={selectedDate}
              className="animate-view-in mt-5 min-h-0 flex-1 overflow-y-auto"
            >
              <h3 className="mb-1 text-lg font-semibold">Dostupni termini</h3>
              <p className="mb-3 text-sm text-[#b7b0a1]">{selectedDateLabel}</p>

              {!isWorkingDay(selectedDate, businessHours) ? (
                <p className="rounded-xl border border-red-300/30 bg-red-300/10 p-3 text-sm">
                  Salon ne radi izabranog dana.
                </p>
              ) : availableSlots.length === 0 ? (
                <p className="rounded-xl border border-[#a88432]/20 bg-[#111113] p-3 text-sm">
                  Nema slobodnih slotova za ovaj dan i uslugu.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {availableSlots.map((slot) => (
                    <button
                      type="button"
                      key={slot}
                      onClick={() => selectSlot(slot)}
                      className={`rounded-lg border px-3 py-3 text-sm transition ${
                        pendingSlot === slot
                          ? "border-[#d7b867] bg-[#d7b867] text-[#141416]"
                          : "border-[#a88432]/30 bg-[#161618] hover:border-[#d7b867]"
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </StepShell>
        {modals}
      </>
    );
  }

  if (step === "form") {
    return (
      <>
        <StepShell
          title="Tvoji podaci"
          onBack={goBack}
          stepKey="form"
          direction={direction}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <DetailsForm
              clientName={clientName}
              phone={phone}
              email={email}
              note={note}
              error={formError}
              onChange={(field, value) => {
                if (field === "clientName") setClientName(value);
                if (field === "phone") setPhone(value);
                if (field === "email") setEmail(value);
                if (field === "note") setNote(value);
              }}
              onSubmit={openFinalModal}
            />
          </div>
        </StepShell>
        {modals}
      </>
    );
  }

  return (
    <>
      <StepShell
        title="Zahtev poslat"
        onBack={goBack}
        stepKey="success"
        direction={direction}
      >
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[#b7b0a1]">
            Salon ce potvrditi termin. Hvala na rezervaciji.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-8 rounded-full bg-[#d7b867] px-6 py-3 font-medium text-[#141416] transition hover:bg-[#ebcb77]"
          >
            Nazad na pocetak
          </button>
        </div>
      </StepShell>
      {modals}
    </>
  );
}
