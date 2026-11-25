import { Bell } from "lucide-react";
import { AlertListItem } from "@/components/common/AlertListItem";

// NOTE: still sample data — wire to the notifications endpoint when ready.
export default function NotificationsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight md:text-3xl">Notifications</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Messages from Tiktiki</p>
      </div>
      <div className="grid gap-2.5 lg:grid-cols-2">
        {[...Array(6)].map((_, i) => (
          <AlertListItem
            key={i}
            icon={Bell}
            tone="primary"
            title="DM-TA-16-6944"
            message="Your Vehicle ACC is OFF!!"
            time="24-Dec-2025 04:46 PM"
          />
        ))}
      </div>
    </div>
  );
}
