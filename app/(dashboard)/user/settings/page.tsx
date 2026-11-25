"use client";

import {
  Bell,
  BellOff,
  Building,
  ChevronRight,
  CreditCard,
  Download,
  Globe,
  Headphones,
  LogOut,
  Palette,
  PlayCircle,
  Smartphone,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { ThemeSegmented } from "@/components/common/ThemeToggle";
import { OPEN_IOS_INSTALL_HINT } from "@/components/pwa/InstallPrompt";
import { useNotifications } from "@/components/providers/UserNotificationProvider";
import { getInitials } from "@/lib/nav";
import { useAuthStore } from "@/store/auth";

const items = [
  { icon: User, label: "Profile" },
  { icon: CreditCard, label: "Payment Guide" },
  { icon: Globe, label: "Language" },
  { icon: Building, label: "Company Information" },
  { icon: Headphones, label: "Customer Service" },
  { icon: PlayCircle, label: "Tutorial" },
];

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();
  const name = user?.name || user?.organization_name || "Tiktiki User";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-xl font-bold tracking-tight md:text-3xl">Settings</h1>

      {/* Profile */}
      <div className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <Avatar className="size-14">
          {user?.image && <AvatarImage src={user.image} alt={name} />}
          <AvatarFallback className="bg-primary text-base font-semibold text-primary-foreground">
            {getInitials(name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
          {user?.contact && (
            <p className="truncate text-xs text-muted-foreground">{user.contact}</p>
          )}
        </div>
      </div>

      {/* Appearance */}
      <Section title="Appearance">
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-3">
            <IconTile icon={Palette} />
            <div>
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-muted-foreground">Light, dark or follow your device</p>
            </div>
          </div>
          <ThemeSegmented />
        </div>
      </Section>

      <NotificationSection />

      {/* General */}
      <Section title="General">
        {items.map(({ icon, label }) => (
          <button
            key={label}
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-accent/60"
          >
            <IconTile icon={icon} />
            <span className="flex-1 text-sm font-medium">{label}</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ))}
      </Section>

      <button
        type="button"
        onClick={() => {
          logout();
          router.replace("/login");
        }}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/5 py-3.5 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
      >
        <LogOut className="size-4" /> Sign out
      </button>
    </div>
  );
}

/** Hidden entirely on desktop / web — notifications are mobile-only. */
function NotificationSection() {
  const { support, permission, enabled, busy, enable } = useNotifications();

  if (support === "desktop") return null;

  let body: React.ReactNode;
  if (support === "ios-needs-install") {
    body = (
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_IOS_INSTALL_HINT))}
        className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-accent/60"
      >
        <IconTile icon={Download} />
        <div className="flex-1">
          <p className="text-sm font-medium">Install the app to get alerts</p>
          <p className="text-xs text-muted-foreground">
            On iPhone, push notifications work only from the Home Screen app.
          </p>
        </div>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>
    );
  } else if (support === "unsupported") {
    body = (
      <div className="flex items-center gap-3 p-4">
        <IconTile icon={Smartphone} />
        <p className="text-sm text-muted-foreground">
          This browser doesn&apos;t support push notifications.
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex items-center gap-3 p-4">
        <IconTile icon={permission === "denied" ? BellOff : Bell} />
        <div className="flex-1">
          <p className="text-sm font-medium">Push notifications</p>
          <p className="text-xs text-muted-foreground">
            {permission === "denied"
              ? "Blocked — allow notifications for Tiktiki in your phone settings."
              : enabled
                ? "You'll receive vehicle alerts on this device."
                : "Ignition, overspeed & geofence alerts."}
          </p>
        </div>
        <Switch
          checked={enabled}
          disabled={busy || enabled || permission === "denied"}
          onCheckedChange={(v) => v && enable()}
          aria-label="Enable push notifications"
        />
      </div>
    );
  }

  return <Section title="Notifications">{body}</Section>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-2 px-1 text-[11px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
        {title}
      </p>
      <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-sm">{children}</div>
    </section>
  );
}

function IconTile({ icon: Icon }: { icon: React.ComponentType<{ className?: string }> }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
      <Icon className="size-4.5" />
    </span>
  );
}
