"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Check, Layers3, Map, Moon, Satellite, Sparkles } from "lucide-react";

type MapStyle =
  "dashboard" | "street" | "pastel" | "dark" | "satellite" | "hybrid";

interface MapStyleControlProps {
  value: MapStyle;
  onChange: (style: MapStyle) => void;
}

interface StyleOption {
  id: MapStyle;
  label: string;
  description: string;
  icon: ReactNode;
}

const allStyles: StyleOption[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Clean fleet monitoring",
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    id: "street",
    label: "Streets",
    description: "Detailed road map",
    icon: <Map className="h-4 w-4" />,
  },
  {
    id: "pastel",
    label: "Pastel",
    description: "Soft colorful map",
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    id: "dark",
    label: "Dark",
    description: "Low-light monitoring",
    icon: <Moon className="h-4 w-4" />,
  },
  {
    id: "satellite",
    label: "Satellite",
    description: "Aerial imagery",
    icon: <Satellite className="h-4 w-4" />,
  },
  {
    id: "hybrid",
    label: "Hybrid",
    description: "Satellite + labels",
    icon: <Layers3 className="h-4 w-4" />,
  },
];

const HAS_DASHBOARD = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_DASHBOARD);
const HAS_PASTEL = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_PASTEL);

const styles = allStyles.filter(
  (s) => (s.id !== "dashboard" || HAS_DASHBOARD) && (s.id !== "pastel" || HAS_PASTEL),
);

export type { MapStyle };

export default function MapStyleControl({
  value,
  onChange,
}: MapStyleControlProps) {
  const [open, setOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);

  /*
   * Close on Escape or a click outside the control.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selected = styles.find((style) => style.id === value) ?? styles[0];

  return (
    <div ref={rootRef} className="pointer-events-auto relative">
      <div>
        {/* Trigger */}

        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          title={`Map style: ${selected.label}`}
          aria-label={`Map style: ${selected.label}`}
          aria-expanded={open}
          className={[
            "flex size-11 items-center justify-center rounded-[10px]",
            "border border-asphalt/10 bg-card shadow-float transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beacon",
            open
              ? "bg-fog text-asphalt"
              : "text-asphalt-soft hover:bg-fog hover:text-asphalt",
          ].join(" ")}
        >
          <Layers3 className="size-4.5" />
        </button>

        {/* Dropdown */}

        {open && (
          <div
            className="
              absolute bottom-[calc(100%+8px)] right-0
              w-64 overflow-hidden rounded-[12px]
              border border-asphalt/10 bg-card shadow-float
            "
          >
            <div className="px-4 pb-1 pt-3 text-[13px] font-semibold text-asphalt">
              Map style
            </div>

            <div className="p-1.5">
              {styles.map((style) => {
                const active = style.id === value;

                return (
                  <button
                    key={style.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onChange(style.id);
                      setOpen(false);
                    }}
                    className={[
                      "flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left transition-colors",
                      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-beacon",
                      active ? "bg-fog" : "hover:bg-fog",
                    ].join(" ")}
                  >
                    <div
                      className={[
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px]",
                        active
                          ? "bg-foreground text-background"
                          : "bg-fog text-asphalt-soft",
                      ].join(" ")}
                    >
                      {style.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-asphalt">
                        {style.label}
                      </div>

                      <div className="truncate text-[11px] text-asphalt-soft">
                        {style.description}
                      </div>
                    </div>

                    {active && (
                      <Check className="h-4 w-4 shrink-0 text-asphalt" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
