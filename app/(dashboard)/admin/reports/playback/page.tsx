import { redirect } from "next/navigation";

/** Playback moved out of Reports into its own page. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const vehicle = (await searchParams).vehicle;
  const id = Array.isArray(vehicle) ? vehicle[0] : vehicle;
  redirect(id ? `/admin/playback?vehicle=${encodeURIComponent(id)}` : "/admin/playback");
}
