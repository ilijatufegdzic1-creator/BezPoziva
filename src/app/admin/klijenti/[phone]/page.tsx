import { getClientCard } from "@/app/admin/actions/clients";
import { loadAdminPageData } from "@/lib/load-page-data";
import { clientKeyFromSegment } from "../client-path";
import { ClientCardPage } from "./client-card-page";

export default async function Page({
  params,
}: {
  params: Promise<{ phone: string }>;
}) {
  const { phone } = await params;
  const phoneKey = clientKeyFromSegment(phone);
  const { data, error } = await loadAdminPageData(() =>
    getClientCard(phoneKey),
  );
  return <ClientCardPage key={phoneKey} card={data} loadError={error ?? ""} />;
}
