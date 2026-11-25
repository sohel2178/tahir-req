import { Barlow_Semi_Condensed } from "next/font/google";

/*
 * Highway-signage face for road things on the live page:
 * plates, speed and odometer. Interface text stays in Geist.
 */
export const signageFont = Barlow_Semi_Condensed({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow-signage",
  display: "swap",
});
