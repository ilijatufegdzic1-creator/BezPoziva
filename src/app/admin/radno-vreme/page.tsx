import { getHoursAdmin } from "@/app/admin/actions/hours";
import { loadAdminPageData } from "@/lib/load-page-data";
import { HoursPage, type HoursTab } from "./hours-page";

const TABS: HoursTab[] = ["salon", "zaposleni", "odmor", "neradni"];

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tab } = await searchParams;
  const { data, error } = await loadAdminPageData(getHoursAdmin);
  return (
    <HoursPage
      initial={data}
      loadError={error}
      initialTab={TABS.find((item) => item === tab) ?? "salon"}
    />
  );
}
