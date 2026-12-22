import { PageNotFound } from "@/components/PageNotFound";

// Kept free of request data: Next renders this one along with every page.
// Unknown addresses go to [...nepoznato], which knows whose site it is.
export default function NotFound() {
  return <PageNotFound />;
}
