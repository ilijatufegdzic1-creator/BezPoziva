import { getFieldOwnerLists } from "@/app/teren/actions/visits";
import { FieldOwnerLists } from "@/components/site/FieldOwnerLists";
import { requireOwnerPage } from "@/lib/field-session";

export default async function ObilasciPage() {
  await requireOwnerPage();
  const lists = await getFieldOwnerLists();
  return (
    <FieldOwnerLists
      purchased={lists.purchased}
      cards={lists.cards}
      salonByVisit={lists.salonByVisit}
    />
  );
}
