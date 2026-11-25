import { redirect } from "next/navigation";

export default function ReportsIndex() {
  redirect("/manager/reports/overview");
}
