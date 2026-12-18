import { redirect } from "next/navigation";

/** Promotions and appearance each have a page of their own now. */
export default function Page() {
  redirect("/admin/promocije");
}
