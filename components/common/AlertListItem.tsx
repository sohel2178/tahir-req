import { Trash2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function AlertListItem({
  icon: Icon,
  title,
  message,
  time,
  tone = "destructive",
  onDelete,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  time: string;
  tone?: "destructive" | "primary" | "warning";
  onDelete?: () => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          tone === "destructive" && "bg-destructive/10 text-destructive",
          tone === "primary" && "bg-primary/10 text-primary",
          tone === "warning" && "bg-warning/15 text-warning-foreground dark:text-warning",
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{message}</p>
        <p className="mt-1 text-xs text-muted-foreground/80">{time}</p>
      </div>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete"
          className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  );
}
