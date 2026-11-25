import type { ReactNode } from "react";
import { StaffLayout } from "@/components/layout/StaffLayout";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <StaffLayout role="admin">{children}</StaffLayout>;
}
