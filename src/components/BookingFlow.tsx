"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  type Appointment,
  type BusyInterval,
  type Employee,
  type PromoDeal,
  type Service,
  FIRST_AVAILABLE_ID,
  addCalendarDays,
  bookingHorizonDays,
  combinedDuration,
  combinedServiceName,
  displayPrice,
  employeesOfferingAll,
  findFirstAvailable,
  formatDayLabel,
  getAvailableSlots,
  getUpcomingDates,
  lastBookableDate,
  promoPriceFor,
  promoWeekdayHintForServices,
  servicesForStaffChoice,
  servicesInCategory,
  staffLabel,
  sumPrices,
  toDateTime,
  uniqueCategories,
} from "@/lib/booking";
import {
  CLIENT_DETAILS_FIELDS,
  clientDetailsErrors,
  forgetClientDetails,
  readClientDetails,
  saveClientDetails,
  type ClientDetailsErrors,
} from "@/lib/client-details";
import { errorText } from "@/lib/error-text";
import { type LoyaltySettings } from "@/lib/loyalty";
import { PRIVACY_PATH, PRIVACY_TITLE } from "@/lib/privacy-policy";
import type { BookingPreselect } from "@/lib/rebook";
import { DEFAULT_SLOT_RULES, type SlotRules } from "@/lib/slot-rules";
import { useBackStep } from "@/lib/use-back-step";
import { DetailsForm } from "@/components/DetailsForm";
import { FinalConfirmModal } from "@/components/FinalConfirmModal";
import { ServiceDetailsModal } from "@/components/ServiceDetailsModal";
import { StaffSelect } from "@/components/StaffSelect";
import { DaysStep } from "@/components/booking/DaysStep";
import { ServiceStep } from "@/components/booking/ServiceStep";
import {
  StepShell,
  type Direction,
} from "@/components/booking/StepShell";
import { SuccessStep } from "@/components/booking/SuccessStep";

const CONFIRM_FLASH_MS = 500;

type Step = "service" | "days" | "form" | "success";

type BookingFlowProps = {
  services: Service[];
  employees: Employee[];
  appointments: BusyInterval[];
  closedDays: string[];
  salonName?: string;
  promoUrl?: string | null;
  promoText?: string;
  promoDeals?: PromoDeal[];
  promoActive?: boolean;
  contactPhone?: string;
  address?: string;
  allowMultiService?: boolean;
  slotRules?: SlotRules;
  instagramUrl?: string;
  loyalty?: LoyaltySettings | null;
  onCreateAppointment: (
    appointment: Appointment,
    options: { website: string },
  ) => Promise<{ confirmed?: boolean } | void> | { confirmed?: boolean } | void;
  onVisitDays?: () => void | Promise<void>;
  onSelectDay?: () => void | Promise<void>;
  onRefreshSlots?: () => void | Promise<void>;
  refreshing?: boolean;
  onExit: () => void;
  onOpenOffer?: () => void;
  /** Chosen by the link the visitor came with, such as „Zakaži ponovo“. */
  preselect?: BookingPreselect | null;
  /** One of our demos: the form offers an example, the end leads to the admin. */
  demo?: boolean;
};

/** What „Popuni primer“ writes on a demo; the email is one nothing is sent to. */
const DEMO_EXAMPLE = {
  clientName: "Petar Petrović",
  phone: "061 234 5678",
  email: "petar@example.com",
};

export function BookingFlow({
  services,
  employees,
  appointments,
  closedDays,
  salonName = "",
  promoUrl = null,
  promoText = "",
  promoDeals = [],
  promoActive = false,
  contactPhone = "",
  address = "",
  allowMultiService = true,
  slotRules = DEFAULT_SLOT_RULES,
  instagramUrl = "",
  loyalty = null,
  onCreateAppointment,
  onVisitDays,
  onSelectDay,
  onRefreshSlots,
  refreshing = false,
  onExit,
  onOpenOffer,
  preselect = null,
  demo = false,
}: BookingFlowProps) {
  const [step, setStep] = useState<Step>("service");
  const [direction, setDirection] = useState<Direction>("forward");
  // The services count more than the employee: one who no longer does them
  // all is not chosen, and a service the salon dropped is left out.
  const [preselectedIds] = useState(() =>
    (preselect?.serviceIds ?? []).filter((id) =>
      services.some((item) => item.id === id),
    ),
  );
  const [staffChoice, setStaffChoice] = useState(() =>
    preselectedIds.length > 0 &&
    employeesOfferingAll(employees, preselectedIds).some(
      (item) => item.id === preselect?.staffId,
    )
      ? (preselect?.staffId ?? FIRST_AVAILABLE_ID)
      : FIRST_AVAILABLE_ID,
  );
  const [category, setCategory] = useState(
    () => services.find((item) => item.id === preselectedIds[0])?.category ?? "",
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(preselectedIds);
  const [detailsService, setDetailsService] = useState<Service | null>(null);
  const [comboError, setComboError] = useState("");
  // Said once after choosing an employee took a chosen service away.
  const [staffNotice, setStaffNotice] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [confirmedSlot, setConfirmedSlot] = useState("");
  // The time „Prvi slobodan termin“ pointed at, marked among the day's times.
  const [suggestedSlot, setSuggestedSlot] = useState("");
  // Set on the way into the day step: the first day with a free time is
  // chosen once it is known, so the times are there without a tap.
  const [autoDay, setAutoDay] = useState(false);
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [finalConfirmed, setFinalConfirmed] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ClientDetailsErrors>({});
  const [daysError, setDaysError] = useState("");
  // From this visitor's last booking here, kept in their own browser.
  const [remembered, setRemembered] = useState(() =>
    demo ? null : readClientDetails(),
  );
  const [clientName, setClientName] = useState(remembered?.clientName ?? "");
  const [phone, setPhone] = useState(remembered?.phone ?? "");
  const [email, setEmail] = useState(remembered?.email ?? "");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const requestIdRef = useRef("");

  const filterStaffId =
    staffChoice !== FIRST_AVAILABLE_ID &&
    employees.some((item) => item.id === staffChoice)
      ? staffChoice
      : null;
  const offeredServices = useMemo(
    () => servicesForStaffChoice(services, employees, filterStaffId),
    [employees, filterStaffId, services],
  );
  const showServiceStaffPicker = employees.length > 1;
  const categoryKeys = useMemo(
    () => uniqueCategories(offeredServices),
    [offeredServices],
  );
  const showCategoryChips = categoryKeys.length >= 2;
  const activeCategory = useMemo(() => {
    if (categoryKeys.length < 2) return "";
    return categoryKeys.includes(category) ? category : (categoryKeys[0] ?? "");
  }, [category, categoryKeys]);
  const activeSelectedIds = useMemo(() => {
    const valid = selectedIds.filter((id) =>
      offeredServices.some((item) => item.id === id),
    );
    return allowMultiService ? valid : valid.slice(0, 1);
  }, [allowMultiService, offeredServices, selectedIds]);

  const listedServices =
    showCategoryChips && activeCategory
      ? servicesInCategory(offeredServices, activeCategory)
      : offeredServices;

  const selectedServices = useMemo(
    () =>
      activeSelectedIds
        .map((id) => services.find((item) => item.id === id))
        .filter((item): item is Service => Boolean(item)),
    [activeSelectedIds, services],
  );

  const offeringEmployees = useMemo(
    () => employeesOfferingAll(employees, activeSelectedIds),
    [activeSelectedIds, employees],
  );
  const showStaffPicker = offeringEmployees.length > 1;
  const selectedStaffId =
    staffChoice !== FIRST_AVAILABLE_ID &&
    employees.some((item) => item.id === staffChoice)
      ? staffChoice
      : offeringEmployees.length === 1
        ? (offeringEmployees[0]?.id ?? null)
        : null;
  const selectedStaffLabel = showStaffPicker
    ? staffLabel(employees, selectedStaffId)
    : "";

  const selectedName = combinedServiceName(selectedServices);
  const bookingService = useMemo(
    () =>
      selectedServices[0]
        ? {
            ...selectedServices[0],
            duration: combinedDuration(selectedServices),
          }
        : undefined,
    [selectedServices],
  );

  const selectedTotals = useMemo(() => {
    const prices = selectedServices.map((item) =>
      promoPriceFor(item, {
        active: promoActive,
        deals: promoDeals,
        dateKey: selectedDate,
      }),
    );
    return {
      current: sumPrices(prices.map((item) => item.current)),
      original: prices.some((item) => item.original)
        ? sumPrices(prices.map((item) => item.original ?? item.current))
        : null,
    };
  }, [promoActive, promoDeals, selectedDate, selectedServices]);

  const promoWeekdayHint = useMemo(() => {
    if (!promoActive) return "";
    return promoWeekdayHintForServices(activeSelectedIds, promoDeals);
  }, [activeSelectedIds, promoActive, promoDeals]);

  const lastDateLabel = useMemo(() => {
    const last = formatDayLabel(lastBookableDate(undefined, slotRules.horizon));
    return `${last.day}. ${last.month}`;
  }, [slotRules.horizon]);
  // Every day that can be booked: the strip scrolls, nothing is held back.
  const visibleDays = useMemo(
    () => getUpcomingDates(bookingHorizonDays(undefined, slotRules.horizon)),
    [slotRules.horizon],
  );

  // Today with no time left (late in the day, or full) is not offered.
  const today = visibleDays[0] ?? "";
  const todayFull = useMemo(
    () =>
      step === "days" &&
      Boolean(today) &&
      getAvailableSlots({
        service: bookingService,
        date: today,
        employees,
        appointments,
        staffId: selectedStaffId,
        closedDays,
        requiredServiceIds: activeSelectedIds,
        services,
        rules: slotRules,
      }).length === 0,
    [
      services,
      slotRules,
      activeSelectedIds,
      appointments,
      bookingService,
      closedDays,
      employees,
      selectedStaffId,
      step,
      today,
    ],
  );

  const availableSlots = useMemo(
    () =>
      getAvailableSlots({
        service: bookingService,
        date: selectedDate,
        employees,
        appointments,
        staffId: selectedStaffId,
        closedDays,
        requiredServiceIds: activeSelectedIds,
        services,
        rules: slotRules,
      }),
    [
      services,
      slotRules,
      appointments,
      bookingService,
      closedDays,
      employees,
      selectedDate,
      activeSelectedIds,
      selectedStaffId,
    ],
  );

  const selectedDateLabel = selectedDate
    ? formatDayLabel(selectedDate).full
    : "";

  // Looked for only on the day step: it walks the days until one has room.
  const firstAvailable = useMemo(
    () =>
      step === "days" && !refreshing
        ? findFirstAvailable({
            service: bookingService,
            employees,
            appointments,
            staffId: selectedStaffId,
            closedDays,
            requiredServiceIds: activeSelectedIds,
            services,
            rules: slotRules,
          })
        : null,
    [
      services,
      slotRules,
      activeSelectedIds,
      appointments,
      bookingService,
      closedDays,
      employees,
      refreshing,
      selectedStaffId,
      step,
    ],
  );

  // On a chosen day with no time left: the first free time after it.
  const lastVisibleDay = visibleDays[visibleDays.length - 1] ?? "";
  const nextAvailable = useMemo(
    () =>
      step === "days" &&
      !refreshing &&
      Boolean(selectedDate) &&
      availableSlots.length === 0
        ? findFirstAvailable({
            fromDate: addCalendarDays(selectedDate, 1),
            lastDate: lastVisibleDay,
            service: bookingService,
            employees,
            appointments,
            staffId: selectedStaffId,
            closedDays,
            requiredServiceIds: activeSelectedIds,
            services,
            rules: slotRules,
          })
        : null,
    [
      services,
      slotRules,
      activeSelectedIds,
      appointments,
      availableSlots.length,
      bookingService,
      closedDays,
      employees,
      lastVisibleDay,
      refreshing,
      selectedDate,
      selectedStaffId,
      step,
    ],
  );

  // Once per visit to the step, and never over a day the visitor picked.
  if (step === "days" && autoDay && firstAvailable) {
    setAutoDay(false);
    if (!selectedDate) setSelectedDate(firstAvailable.date);
  }

  const hasPromo = Boolean(promoUrl || promoText);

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
      setFinalConfirmed(false);
      setFormError("");
      goToStep("days", "back");
      return;
    }
    if (step === "success") {
      onExit();
    }
  };

  const closeFinalModal = () => {
    if (submittingRef.current || finalConfirmed) return;
    setShowFinalModal(false);
  };

  // The phone's back button goes one step back, like „Nazad“, and closes an
  // open window first; what was chosen and typed stays.
  useBackStep(true, onExit);
  useBackStep(step === "days" || step === "form", goBack);
  useBackStep(step === "form", goBack);
  useBackStep(detailsService !== null, () => setDetailsService(null));
  useBackStep(showFinalModal, closeFinalModal);

  const toggleService = (id: string) => {
    setComboError("");
    setStaffNotice("");
    setSelectedIds((current) => {
      if (!allowMultiService) {
        return current.includes(id) ? [] : [id];
      }
      return current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
    });
  };

  const goToDays = () => {
    if (selectedServices.length === 0) return;
    const offering = employeesOfferingAll(employees, activeSelectedIds);
    if (offering.length === 0) {
      setComboError(
        "Nijedan zaposleni ne radi sve izabrane usluge. Skinite kombinaciju.",
      );
      return;
    }
    setComboError("");
    setSelectedDate("");
    setSuggestedSlot("");
    setConfirmedSlot("");
    setStaffNotice("");
    setFormError("");
    setDaysError("");
    setAutoDay(true);
    goToStep("days", "forward");
    void onVisitDays?.();
  };

  const goToFirstAvailable = () => {
    if (!firstAvailable) return;
    if (firstAvailable.date !== selectedDate) selectDay(firstAvailable.date);
    setSuggestedSlot(firstAvailable.slot);
  };

  const goToNextAvailable = () => {
    if (!nextAvailable) return;
    selectDay(nextAvailable.date);
    setSuggestedSlot(nextAvailable.slot);
  };

  const selectDay = (dateKey: string) => {
    setAutoDay(false);
    setSelectedDate(dateKey);
    setSuggestedSlot("");
    setConfirmedSlot("");
    setFormError("");
    setDaysError("");
    void onSelectDay?.();
  };

  const selectSlot = (slot: string) => {
    if (refreshing) return;
    setConfirmedSlot(slot);
    setFormError("");
    setDaysError("");
    goToStep("form", "forward");
  };

  const startNewBooking = () => {
    setSelectedIds([]);
    setSelectedDate("");
    setConfirmedSlot("");
    setComboError("");
    setFormError("");
    setDaysError("");
    setNote("");
    goToStep("service", "forward");
  };

  const openFinalModal = () => {
    const errors = clientDetailsErrors({ clientName, phone, email });
    const firstWrong = CLIENT_DETAILS_FIELDS.find((field) => errors[field]);
    setFormError("");
    if (firstWrong) {
      // Written first, so the message is read out together with the field.
      flushSync(() => setFieldErrors(errors));
      document.getElementById(firstWrong)?.focus();
      return;
    }
    setFieldErrors({});
    setFinalConfirmed(false);
    requestIdRef.current = crypto.randomUUID();
    setShowFinalModal(true);
  };

  // Whether the salon confirms bookings at once: the last screen then says
  // the appointment is confirmed, not that it waits.
  const [bookedConfirmed, setBookedConfirmed] = useState(false);

  const submitAppointment = async () => {
    if (!bookingService || !selectedDate || !confirmedSlot) return;
    if (submittingRef.current || finalConfirmed) return;
    submittingRef.current = true;
    setSubmitting(true);

    const start = toDateTime(selectedDate, confirmedSlot);
    const end = new Date(
      start.getTime() + bookingService.duration * 60 * 1000,
    );

    try {
      const created = await onCreateAppointment({
        id: requestIdRef.current || crypto.randomUUID(),
        clientName: clientName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        serviceId: bookingService.id,
        serviceIds: activeSelectedIds,
        staffId: selectedStaffId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        note: note.trim(),
        status: "pending",
      }, { website });
      setBookedConfirmed(created?.confirmed === true);
    } catch (error) {
      submittingRef.current = false;
      setSubmitting(false);
      setFinalConfirmed(false);
      setShowFinalModal(false);
      const message =
        errorText(error, "Neuspelo slanje.");
      if (message.includes("Termin više nije slobodan")) {
        setConfirmedSlot("");
        setFormError("");
        setDaysError(message);
        goToStep("days", "back");
        void onRefreshSlots?.();
        return;
      }
      setFormError(message);
      return;
    }

    setSubmitting(false);
    setFinalConfirmed(true);
    await new Promise((resolve) => window.setTimeout(resolve, CONFIRM_FLASH_MS));
    setShowFinalModal(false);
    setFinalConfirmed(false);
    submittingRef.current = false;
    if (!demo) {
      // For the next booking here; the form is filled with it from now on.
      const details = {
        clientName: clientName.trim(),
        phone: phone.trim(),
        email: email.trim(),
      };
      saveClientDetails(details);
      setRemembered(details);
    }
    setNote("");
    goToStep("success", "forward");
  };

  const applyStaffChoice = (next: string) => {
    setStaffChoice(next);
    setComboError("");
    const nextStaffId =
      next !== FIRST_AVAILABLE_ID &&
      employees.some((item) => item.id === next)
        ? next
        : null;
    const nextOffered = servicesForStaffChoice(
      services,
      employees,
      nextStaffId,
    );
    // Services this employee does not do leave the choice; say which, so
    // the count does not drop without a word.
    const dropped = selectedServices.filter(
      (service) => !nextOffered.some((item) => item.id === service.id),
    );
    const name = employees.find((item) => item.id === nextStaffId)?.name;
    setStaffNotice(
      dropped.length > 0 && name
        ? `${name} ne radi: ${dropped.map((item) => item.name).join(", ")}. ${
            dropped.length === 1 ? "Usluga je skinuta" : "Usluge su skinute"
          } sa izbora.`
        : "",
    );
    setSelectedIds((ids) =>
      ids.filter((id) => nextOffered.some((item) => item.id === id)),
    );
  };

  const firstAvailableOption = {
    id: FIRST_AVAILABLE_ID,
    name: "Prvi slobodni",
  };

  const serviceStaffPicker = showServiceStaffPicker ? (
    <div className="mb-4 shrink-0">
      <StaffSelect
        value={staffChoice}
        options={[
          firstAvailableOption,
          ...employees.map((item) => ({
            id: item.id,
            name: item.name,
            photoUrl: item.photoUrl,
          })),
        ]}
        onChange={applyStaffChoice}
      />
    </div>
  ) : null;

  let stepContent: ReactNode = null;

  if (step === "service") {
    stepContent = (
      <StepShell
        beforeTitle={serviceStaffPicker}
        onBack={goBack}
        onOpenOffer={onOpenOffer}
        stepKey="service"
        step={1}
        direction={direction}
        salonName={salonName}
      >
        <ServiceStep
          loyalty={loyalty}
          hasPromo={hasPromo}
          promoUrl={promoUrl}
          promoText={promoText}
          showCategoryChips={showCategoryChips}
          categoryKeys={categoryKeys}
          activeCategory={activeCategory}
          selectedCategories={categoryKeys.filter((key) =>
            servicesInCategory(offeredServices, key).some((item) =>
              activeSelectedIds.includes(item.id),
            ),
          )}
          allowMultiService={allowMultiService}
          listedServices={listedServices}
          employeesCount={employees.length}
          activeSelectedIds={activeSelectedIds}
          promoActive={promoActive}
          promoDeals={promoDeals}
          comboError={comboError}
          notice={staffNotice}
          selectedTotals={selectedTotals}
          contactPhone={contactPhone}
          address={address}
          salonName={salonName}
          instagramUrl={instagramUrl}
          onSelectCategory={(key) => {
            setCategory(key);
            setComboError("");
            setStaffNotice("");
          }}
          onToggleService={toggleService}
          onOpenDetails={setDetailsService}
          onContinue={goToDays}
        />
      </StepShell>
    );
  } else if (step === "days") {
    stepContent = (
      <StepShell
        title="Izaberite dan"
        onBack={goBack}
        onOpenOffer={onOpenOffer}
        stepKey="days"
        step={2}
        direction={direction}
        salonName={salonName}
      >
        <DaysStep
          selectedName={selectedName}
          bookingDuration={bookingService?.duration}
          staffName={
            employees.length > 1 ? staffLabel(employees, selectedStaffId) : ""
          }
          visibleDays={visibleDays}
          fullDays={todayFull ? [today] : []}
          lastDateLabel={lastDateLabel}
          selectedDate={selectedDate}
          selectedDateLabel={selectedDateLabel}
          selectedStaffId={selectedStaffId}
          activeSelectedIds={activeSelectedIds}
          employees={employees}
          closedDays={closedDays}
          availableSlots={availableSlots}
          daysError={daysError}
          promoWeekdayHint={promoWeekdayHint}
          refreshing={refreshing}
          suggestedSlot={suggestedSlot}
          firstAvailableDate={firstAvailable?.date ?? ""}
          onFirstAvailable={goToFirstAvailable}
          hasNextAvailable={Boolean(nextAvailable)}
          onNextAvailable={goToNextAvailable}
          onSelectDay={selectDay}
          onSelectSlot={selectSlot}
        />
      </StepShell>
    );
  } else if (step === "form") {
    stepContent = (
      <StepShell
        title="Vaši podaci"
        onBack={goBack}
        onOpenOffer={onOpenOffer}
        stepKey="form"
        step={3}
        direction={direction}
        salonName={salonName}
      >
        <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
          <DetailsForm
            clientName={clientName}
            phone={phone}
            email={email}
            note={note}
            website={website}
            error={formError}
            fieldErrors={fieldErrors}
            onForget={
              remembered
                ? () => {
                    forgetClientDetails();
                    setRemembered(null);
                    setClientName("");
                    setPhone("");
                    setEmail("");
                    setFieldErrors({});
                  }
                : undefined
            }
            onChange={(field, value) => {
              if (field in fieldErrors) {
                setFieldErrors((current) => ({ ...current, [field]: undefined }));
              }
              if (field === "clientName") setClientName(value);
              if (field === "phone") setPhone(value);
              if (field === "email") setEmail(value);
              if (field === "note") setNote(value);
              if (field === "website") setWebsite(value);
            }}
            onSubmit={openFinalModal}
            summary={{
              title: selectedName,
              detail: [
                selectedDateLabel,
                confirmedSlot,
                showStaffPicker ? selectedStaffLabel : "",
                selectedTotals.current
                  ? displayPrice(selectedTotals.current)
                  : "",
              ]
                .filter(Boolean)
                .join(" · "),
            }}
            onFillExample={
              demo
                ? () => {
                    setClientName(DEMO_EXAMPLE.clientName);
                    setPhone(DEMO_EXAMPLE.phone);
                    setEmail(DEMO_EXAMPLE.email);
                    setFormError("");
                    setFieldErrors({});
                  }
                : undefined
            }
          />
          {/* The form fills the screen, so this is one scroll lower. It opens
              in a new tab, so what is already typed stays. */}
          <p className="pt-6 pb-2 text-center text-xs text-muted">
            Podaci služe za zakazivanje i vođenje termina.{" "}
            <a
              href={PRIVACY_PATH}
              target="_blank"
              rel="noopener"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {PRIVACY_TITLE}
            </a>
          </p>
        </div>
      </StepShell>
    );
  } else {
    stepContent = (
      <StepShell
        title={bookedConfirmed ? "Termin potvrđen" : "Zahtev poslat"}
        onBack={goBack}
        onOpenOffer={onOpenOffer}
        stepKey="success"
        direction={direction}
        salonName={salonName}
      >
        <SuccessStep
          selectedName={selectedName}
          selectedStaffLabel={selectedStaffLabel}
          selectedDateLabel={selectedDateLabel}
          confirmedSlot={confirmedSlot}
          price={selectedTotals.current}
          confirmed={bookedConfirmed}
          adminHref={
            demo
              ? bookedConfirmed
                ? "/ulaz/demo"
                : "/ulaz/demo?dalje=rezervacije"
              : undefined
          }
          onNewBooking={startNewBooking}
          onExit={onExit}
        />
      </StepShell>
    );
  }

  return (
    <>
      {stepContent}
      {detailsService ? (
        <ServiceDetailsModal
          name={detailsService.name}
          details={detailsService.details}
          onClose={() => setDetailsService(null)}
        />
      ) : null}
      {showFinalModal && selectedName && confirmedSlot ? (
        <FinalConfirmModal
          serviceName={selectedName}
          staffLabel={showStaffPicker ? selectedStaffLabel : undefined}
          dateLabel={selectedDateLabel}
          slot={confirmedSlot}
          price={selectedTotals.current}
          clientName={clientName}
          phone={phone}
          email={email}
          submitting={submitting}
          confirmed={finalConfirmed}
          onConfirm={() => void submitAppointment()}
          onCancel={closeFinalModal}
        />
      ) : null}
    </>
  );
}
