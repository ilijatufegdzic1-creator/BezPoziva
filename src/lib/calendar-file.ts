/** An appointment as a file every calendar app can open. */
export type CalendarEvent = {
  /** The same appointment always has the same one, so a new time replaces it. */
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  address?: string;
  description?: string;
};

export const CALENDAR_FILE_NAME = "termin.ics";
export const CALENDAR_CONTENT_TYPE =
  "text/calendar; charset=utf-8; method=PUBLISH";

const utcStamp = (value: string | number) =>
  new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, "");

const escapeText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");

/** Lines hold at most 75 bytes; a longer one goes on after a space. */
const fold = (line: string) => {
  const encoder = new TextEncoder();
  const rows: string[] = [];
  let row = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 74) {
      rows.push(row);
      row = "";
      size = 0;
    }
    row += char;
    size += bytes;
  }
  rows.push(row);
  return rows.join("\r\n ");
};

export const calendarFile = (event: CalendarEvent, now = Date.now()) => {
  const address = event.address?.trim();
  const description = event.description?.trim();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BezPoziva//Zakazivanje//SR",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id}@bezpoziva.rs`,
    // Grows with time, so a file made after a move counts as the newer one.
    `SEQUENCE:${Math.floor(now / 60_000)}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(event.startTime)}`,
    `DTEND:${utcStamp(event.endTime)}`,
    `SUMMARY:${escapeText(event.title)}`,
    ...(address ? [`LOCATION:${escapeText(address)}`] : []),
    ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
};

/** What the client's calendar says about an appointment at a salon. */
export const appointmentCalendarFile = (input: {
  id: string;
  salonName: string;
  serviceName: string;
  staffName?: string | null;
  startTime: string;
  endTime: string;
  address?: string;
  salonPhone?: string;
  manageUrl?: string;
  /** When the message with it was made; see SEQUENCE. Now when left out. */
  madeAt?: number;
}) =>
  calendarFile(
    {
      id: input.id,
      title: `${input.serviceName}, ${input.salonName}`,
      startTime: input.startTime,
      endTime: input.endTime,
      address: input.address,
      description: [
        input.staffName ? `Zaposleni: ${input.staffName}` : "",
        input.salonPhone?.trim()
          ? `Telefon salona: ${input.salonPhone.trim()}`
          : "",
        input.manageUrl ? `Otkazivanje i promena: ${input.manageUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
    input.madeAt,
  );
