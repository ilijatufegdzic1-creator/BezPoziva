import { expect, it } from "vitest";
import type { BusinessHours, Service } from "@/lib/booking";
import { salonStructuredData } from "@/lib/salon-structured-data";

const day = (over: Partial<BusinessHours>): BusinessHours => ({
  day: 1,
  label: "",
  enabled: true,
  start: "09:00",
  end: "17:00",
  ...over,
});
const service = (name: string, price: string) =>
  ({ id: name, name, price, duration: 30 }) as Service;

it("describes the salon with its hours, pause and prices", () => {
  const data = salonStructuredData({
    url: "https://studio.example/",
    name: "Studio",
    phone: "061",
    address: "Ulica 1",
    imageUrl: "/hero.webp",
    hours: [
      day({ breakStart: "12:00", breakEnd: "13:00" }),
      day({ day: 0, enabled: false }),
    ],
    services: [service("Šišanje", "1.500 RSD"), service("Farbanje", "Po dogovoru")],
  });
  expect(data.image).toBe("https://studio.example/hero.webp");
  expect(data.openingHoursSpecification).toEqual([
    expect.objectContaining({ dayOfWeek: "Monday", opens: "09:00", closes: "12:00" }),
    expect.objectContaining({ dayOfWeek: "Monday", opens: "13:00", closes: "17:00" }),
  ]);
  expect(data.makesOffer?.[0]).toMatchObject({ price: 1500, priceCurrency: "RSD" });
  expect(data.makesOffer?.[1]).not.toHaveProperty("price");
});

it("leaves out what the salon has not filled in", () => {
  const data = salonStructuredData({
    url: "https://studio.example",
    name: "Studio",
    phone: "",
    address: "",
    imageUrl: "",
    hours: [],
    services: [],
  });
  expect(Object.keys(data)).toEqual([
    "@context",
    "@type",
    "@id",
    "name",
    "url",
    "potentialAction",
  ]);
});
