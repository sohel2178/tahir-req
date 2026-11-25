import type { ReactNode } from "react";
import { StaffLayout } from "@/components/layout/StaffLayout";

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <StaffLayout role="manager">{children}</StaffLayout>;
}
