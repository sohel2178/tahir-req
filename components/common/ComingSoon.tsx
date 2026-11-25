import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";
import { PageHeader } from "./PageHeader";
import { EmptyState } from "./EmptyState";

export function ComingSoon({
  title,
  section,
  icon = Construction,
}: {
  title: string;
  section: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="space-y-5">
      <PageHeader section={section} icon={icon} title={title} />
      <EmptyState
        icon={icon}
        title="Coming soon"
        description="This section is under construction."
      />
    </div>
  );
}
