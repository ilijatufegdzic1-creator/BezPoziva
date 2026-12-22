import { type BookingSnapshot, getBookingSnapshot } from "@/app/booking-actions";
import { HomeClient } from "@/components/HomeClient";
import { SalonLoadError } from "@/components/SalonLoadError";
import { fetchAboutPageByWorkspace } from "@/lib/about-page-data";
import { loadPageData } from "@/lib/load-page-data";
import { getAppOrigin } from "@/lib/manage-token";
import { parsePreselect } from "@/lib/rebook";
import { salonStructuredData } from "@/lib/salon-structured-data";
import { getSiteWorkspace } from "@/lib/tenant";

/** Only for a real, working salon: a demo is not a place anyone can visit. */
const loadStructuredData = async (salon: BookingSnapshot) => {
  const site = await getSiteWorkspace();
  if (site.kind !== "client" || site.status !== "active") return null;
  const [origin, { salonHours }] = await Promise.all([
    getAppOrigin(),
    // Cached with the salon's other public data.
    fetchAboutPageByWorkspace(site.id),
  ]);
  return salonStructuredData({
    url: origin,
    name: salon.salonName || "Salon",
    phone: salon.contactPhone,
    address: salon.address,
    imageUrl: salon.heroUrl,
    hours: salonHours,
    services: salon.services,
    profiles: salon.instagramUrl ? [salon.instagramUrl] : [],
  });
};

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const rezervisi = params.rezervisi;
  const startBooking =
    rezervisi === "1" || (Array.isArray(rezervisi) && rezervisi.includes("1"));

  // The landing view shows no slots, so busy times are only read up front
  // when the page opens straight on the booking flow.
  const { data, error } = await loadPageData(() =>
    getBookingSnapshot({ withAvailability: startBooking }),
  );
  if (!data) return <SalonLoadError message={error} />;
  const structuredData = await loadStructuredData(data);
  return (
    <>
      {structuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      ) : null}
      <HomeClient
        snapshot={data}
        startBooking={startBooking}
        preselect={startBooking ? parsePreselect(params) : null}
      />
    </>
  );
}
