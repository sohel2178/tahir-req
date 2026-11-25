"use client";

import { ClipboardPlus, ChartNoAxesCombined, Route } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { label: "Trip Report", icon: Route },
  { label: "Hourly Report", icon: ClipboardPlus },
  { label: "Chart", icon: ChartNoAxesCombined },
];

export function MonthlyBottomBottomNav({
  activeIndex,
  setActiveIndex,
}: {
  activeIndex: number;
  setActiveIndex: (index: number) => void;
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t bg-card/95 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
      {nav.map((n) => {
        const active = activeIndex === nav.indexOf(n);
        const Icon = n.icon;
        return (
          <div
            key={n.label}
            className={cn(
              "flex flex-col items-center text-xs",
              active ? "text-primary font-semibold" : "text-muted-foreground"
            )}
            onClick={() => setActiveIndex(nav.indexOf(n))}
          >
            <Icon className={cn("h-5 w-5 mb-1", active && "text-primary")} />
            {n.label}
          </div>
        );
      })}
    </nav>
  );
}
