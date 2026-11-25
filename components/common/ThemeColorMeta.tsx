"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

const LIGHT = "#16364d";
const DARK = "#0b1620";

/** Keeps the browser / PWA status bar color in sync with the active theme. */
export function ThemeColorMeta() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!resolvedTheme) return;
    const color = resolvedTheme === "dark" ? DARK : LIGHT;
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((m) => {
        m.setAttribute("content", color);
        m.removeAttribute("media");
      });
  }, [resolvedTheme]);

  return null;
}
