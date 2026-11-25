import {
  AlarmClock,
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarCheck,
  Command,
  Cpu,
  Activity,
  BatteryMedium,
  Car,
  ChartNoAxesColumnIncreasing,
  CirclePlay,
  FileBarChart,
  Gauge,
  HeartPulse,
  Home,
  MapPin,
  Route,
  Settings,
  ShieldAlert,
  CalendarDays,
  CalendarRange,
  Zap,
  Smartphone,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type Role = "admin" | "manager" | "user";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** match only the exact path (e.g. "/user") */
  exact?: boolean;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
  /** render as a collapsible group (Reports) */
  collapsible?: boolean;
  icon?: LucideIcon;
};

/** Report catalogue — order shown in the sidebar. slug = /{role}/reports/<slug> */
export const REPORTS: { slug: string; label: string; icon: LucideIcon }[] = [
  { slug: "overview", label: "Overview", icon: FileBarChart },
  { slug: "trips", label: "Trip Report", icon: Route },
  { slug: "history", label: "Vehicle History", icon: MapPin },
  { slug: "playback", label: "Playback", icon: CirclePlay },
  { slug: "daily", label: "Daily Trip", icon: CalendarDays },
  { slug: "monthly", label: "Monthly Report", icon: CalendarRange },
  { slug: "mileage", label: "Mileage", icon: Activity },
  { slug: "stops", label: "Stops & Parking", icon: Car },
  { slug: "acc", label: "ACC / Ignition", icon: Zap },
  { slug: "overspeed", label: "Overspeed", icon: ShieldAlert },
  { slug: "speed", label: "Speed Analysis", icon: Gauge },
  { slug: "voltage", label: "Voltage", icon: BatteryMedium },
  { slug: "alerts", label: "Alert Report", icon: Bell },
  { slug: "utilization", label: "Utilization", icon: ChartNoAxesColumnIncreasing },
  { slug: "device-health", label: "Device Health", icon: HeartPulse },
];

const reportsGroup = (role: Role): NavGroup => ({
  title: "Reports",
  collapsible: true,
  icon: FileBarChart,
  items: REPORTS.map((r) => ({
    label: r.label,
    icon: r.icon,
    href: `/${role}/reports/${r.slug}`,
  })),
});

export const NAV: Record<Role, NavGroup[]> = {
  admin: [
    {
      title: "Workspace",
      items: [
        { label: "Live Tracking", icon: MapPin, href: "/admin/live" },
        { label: "Users", icon: Users, href: "/admin/users" },
        { label: "Devices", icon: Smartphone, href: "/admin/devices" },
        { label: "Unassigned", icon: UserMinus, href: "/admin/unassign" },
        { label: "Alerts", icon: AlarmClock, href: "/admin/alerts" },
        { label: "Commands", icon: Command, href: "/admin/commands" },
      ],
    },
    reportsGroup("admin"),
    {
      title: "Billing",
      items: [
        {
          label: "Retail Collections",
          icon: Wallet,
          href: "/admin/retail-collections",
        },
        {
          label: "Daily Collections",
          icon: CalendarCheck,
          href: "/admin/daily-collections",
        },
      ],
    },
    {
      title: "Management",
      items: [
        { label: "Device Models", icon: Cpu, href: "/admin/device-models" },
        { label: "References", icon: BookOpen, href: "/admin/references" },
        { label: "Notifications", icon: Bell, href: "/admin/notifications" },
        { label: "User Requests", icon: UserPlus, href: "/admin/requests" },
        {
          label: "Disconnected",
          icon: AlertTriangle,
          href: "/admin/disconnected",
        },
      ],
    },
  ],
  manager: [
    {
      title: "Workspace",
      items: [
        { label: "Live Tracking", icon: MapPin, href: "/manager/live" },
        { label: "Users", icon: Users, href: "/manager/users" },
        { label: "Devices", icon: Smartphone, href: "/manager/devices" },
        { label: "Alerts", icon: AlarmClock, href: "/manager/alerts" },
      ],
    },
    reportsGroup("manager"),
  ],
  user: [
    {
      title: "Main",
      items: [
        { label: "My Vehicles", icon: Home, href: "/user", exact: true },
        { label: "Live Tracking", icon: MapPin, href: "/user/live" },
        { label: "Alerts", icon: AlertTriangle, href: "/user/alerts" },
        { label: "Notifications", icon: Bell, href: "/user/notifications" },
      ],
    },
    reportsGroup("user"),
    {
      title: "Account",
      items: [{ label: "Settings", icon: Settings, href: "/user/settings" }],
    },
  ],
};

/** Bottom tab bar items (user role, mobile). */
export const USER_TABS: NavItem[] = [
  { href: "/user", label: "Vehicles", icon: Home, exact: true },
  { href: "/user/live", label: "Live", icon: MapPin },
  { href: "/user/alerts", label: "Alerts", icon: AlertTriangle },
  { href: "/user/reports", label: "Reports", icon: FileBarChart },
  { href: "/user/settings", label: "Settings", icon: Settings },
];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  manager: "Manager",
  user: "Customer",
};

export function isNavActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const DEVICE_PAGE_TITLES: Record<string, string> = {
  live: "Live Tracking",
  "live-tracking": "Live Tracking",
  "daily-report": "Daily Report",
  "daily-travel-report": "Daily Travel Report",
  "monthly-report": "Monthly Report",
  "range-travel-report": "Range Travel Report",
  "speed-report": "Speed Report",
  "voltage-report": "Voltage Report",
};

export function getPageTitle(pathname: string, role: Role): string {
  const last = pathname.split("/").filter(Boolean).pop() ?? "";
  if (DEVICE_PAGE_TITLES[last]) return DEVICE_PAGE_TITLES[last];

  let best: NavItem | undefined;
  for (const group of NAV[role]) {
    for (const item of group.items) {
      if (isNavActive(pathname, item)) {
        if (!best || item.href.length > best.href.length) best = item;
      }
    }
  }
  if (best) return best.label;
  return role === "user" ? "My Vehicles" : "Dashboard";
}

export function getInitials(name?: string) {
  if (!name) return "TT";
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "TT"
  );
}
