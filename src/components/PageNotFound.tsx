import { DeadEnd } from "@/components/DeadEnd";

export function PageNotFound() {
  return (
    <DeadEnd
      title="Stranica nije pronađena"
      message="Adresa je možda pogrešno ukucana ili stranica više ne postoji."
      homeLabel="Idi na početnu"
    />
  );
}
