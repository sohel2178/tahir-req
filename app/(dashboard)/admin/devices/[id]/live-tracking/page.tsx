import { redirect } from "next/navigation";

export default async function LiveTrackingRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/live?vehicleId=${encodeURIComponent(id)}`);
}
