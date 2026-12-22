import { getBookingSnapshot } from "@/app/booking-actions";
import { HomeClient } from "@/components/HomeClient";
import { SalonLoadError } from "@/components/SalonLoadError";
import { loadPageData } from "@/lib/load-page-data";
import { parsePreselect } from "@/lib/rebook";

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
  return (
    <HomeClient
      snapshot={data}
      startBooking={startBooking}
      preselect={startBooking ? parsePreselect(params) : null}
    />
  );
}
