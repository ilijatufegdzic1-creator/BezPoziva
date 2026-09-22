export type Service = {
  id: string;
  name: string;
  duration: number;
  price: string;
};

export type AppointmentStatus = "pending" | "confirmed" | "cancelled";

export type Appointment = {
  id: string;
  clientName: string;
  phone: string;
  email: string;
  serviceId: string;
  startTime: string;
  endTime: string;
  note: string;
  status: AppointmentStatus;
};

export type BusinessHours = {
  day: number;
  label: string;
  enabled: boolean;
  start: string;
  end: string;
};

export const SERVICES: Service[] = [
  { id: "fade", name: "Fade sisanje", duration: 45, price: "1.200 RSD" },
  { id: "classic", name: "Klasicno sisanje", duration: 30, price: "900 RSD" },
  { id: "beard", name: "Sredjivanje brade", duration: 20, price: "700 RSD" },
];

export const INITIAL_HOURS: BusinessHours[] = [
  { day: 1, label: "Ponedeljak", enabled: true, start: "09:00", end: "18:00" },
  { day: 2, label: "Utorak", enabled: true, start: "09:00", end: "18:00" },
  { day: 3, label: "Sreda", enabled: true, start: "09:00", end: "18:00" },
  { day: 4, label: "Cetvrtak", enabled: true, start: "09:00", end: "18:00" },
  { day: 5, label: "Petak", enabled: true, start: "09:00", end: "19:00" },
  { day: 6, label: "Subota", enabled: true, start: "10:00", end: "16:00" },
  { day: 0, label: "Nedelja", enabled: false, start: "10:00", end: "16:00" },
];

export const DAY_SHORT = ["Ned", "Pon", "Uto", "Sre", "Cet", "Pet", "Sub"];

export const MONTH_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "maj",
  "jun",
  "jul",
  "avg",
  "sep",
  "okt",
  "nov",
  "dec",
];

export const MONTH_FULL = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "avgust",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
];

export const DAY_FULL = [
  "nedelja",
  "ponedeljak",
  "utorak",
  "sreda",
  "cetvrtak",
  "petak",
  "subota",
];

export const toDateKey = (value: Date) => {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const TODAY = toDateKey(new Date());

export const toDateTime = (date: string, time: string) =>
  new Date(`${date}T${time}:00`);

export const formatTime = (value: Date) => value.toTimeString().slice(0, 5);

export const formatDayLabel = (dateKey: string) => {
  const date = new Date(`${dateKey}T12:00:00`);
  const dayIndex = date.getDay();
  const monthIndex = date.getMonth();

  return {
    short: DAY_SHORT[dayIndex],
    day: date.getDate(),
    month: MONTH_SHORT[monthIndex],
    full: `${DAY_FULL[dayIndex]}, ${date.getDate()}. ${MONTH_FULL[monthIndex]}`,
  };
};

export const getUpcomingDates = (count: number, fromDate = new Date()) => {
  const dates: string[] = [];
  const cursor = new Date(fromDate);
  cursor.setHours(12, 0, 0, 0);

  while (dates.length < count) {
    dates.push(toDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
};

export const getAvailableSlots = ({
  service,
  date,
  businessHours,
  appointments,
}: {
  service: Service | undefined;
  date: string;
  businessHours: BusinessHours[];
  appointments: Appointment[];
}) => {
  if (!service) return [];

  const day = new Date(`${date}T12:00:00`).getDay();
  const dayConfig = businessHours.find((item) => item.day === day);
  if (!dayConfig?.enabled) return [];

  const stepMinutes = 30;
  const startDate = toDateTime(date, dayConfig.start);
  const endDate = toDateTime(date, dayConfig.end);
  const slots: string[] = [];

  for (
    let cursor = new Date(startDate);
    cursor < endDate;
    cursor = new Date(cursor.getTime() + stepMinutes * 60 * 1000)
  ) {
    const appointmentEnd = new Date(
      cursor.getTime() + service.duration * 60 * 1000,
    );
    if (appointmentEnd > endDate) continue;

    const overlaps = appointments.some((item) => {
      if (item.status === "cancelled") return false;

      const start = new Date(item.startTime);
      const end = new Date(item.endTime);

      return (
        cursor.toDateString() === start.toDateString() &&
        cursor < end &&
        appointmentEnd > start
      );
    });

    if (!overlaps) slots.push(formatTime(cursor));
  }

  return slots;
};

export const isWorkingDay = (dateKey: string, businessHours: BusinessHours[]) => {
  const day = new Date(`${dateKey}T12:00:00`).getDay();
  return businessHours.find((item) => item.day === day)?.enabled ?? false;
};
