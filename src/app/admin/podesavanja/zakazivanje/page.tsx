import { redirect } from "next/navigation";

/** The rules moved to „Klijenti i lojalnost“; old links land there. */
export default function Page() {
  redirect("/admin/klijenti?tab=pravila");
}
