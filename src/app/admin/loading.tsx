import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";

export default function Loading() {
  return (
    <AdminPageFrame>
      <AdminSkeleton rows={6} />
    </AdminPageFrame>
  );
}
