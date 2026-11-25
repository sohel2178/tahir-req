import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "primary" | "success" | "warning" | "destructive" | "muted";

const TONES: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning-foreground dark:text-warning",
  destructive: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "primary",
  active,
  onClick,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: Tone;
  active?: boolean;
  onClick?: () => void;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "group min-w-0 overflow-hidden rounded-xl border bg-card text-left shadow-sm transition-all duration-200 sm:rounded-2xl",
        onClick && "hover:-translate-y-0.5 hover:shadow-md",
        active && "border-primary ring-2 ring-primary/20",
      )}
    >
      <div className="flex min-h-24 flex-col justify-between gap-3 p-3 sm:min-h-28 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">{title}</p>
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-9 sm:rounded-xl",
              TONES[tone],
            )}
          >
            <Icon className="size-4" />
          </div>
        </div>
        <div>
          <p className="text-2xl leading-none font-bold tracking-tight sm:text-3xl">{value}</p>
          {subtitle && (
            <p className="mt-1 text-[10px] text-muted-foreground">{subtitle}</p>
          )}
        </div>
      </div>
    </Comp>
  );
}
