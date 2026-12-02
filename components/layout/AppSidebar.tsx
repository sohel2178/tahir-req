"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronDown, ChevronUp, LogOut, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { BrandLogo } from "@/components/common/BrandLogo";
import { ThemeSegmented } from "@/components/common/ThemeToggle";
import {
  NAV,
  ROLE_LABEL,
  getInitials,
  isNavActive,
  type NavGroup,
  type Role,
} from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";

type Props = {
  role: Role;
  mobileOpen: boolean;
  onMobileClose: () => void;
};

export function AppSidebar({ role, mobileOpen, onMobileClose }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // close drawer on navigation
  useEffect(() => {
    onMobileClose();
    setMenuOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // close user menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  // lock body scroll while drawer is open on mobile
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const name = user?.name || user?.organization_name || "Tiktiki User";
  const settingsHref = role === "user" ? "/user/settings" : null;

  return (
    <>
      {/* Mobile overlay */}
      <button
        type="button"
        aria-label="Close navigation"
        onClick={onMobileClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] transition-opacity md:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[86vw] flex-col",
          "border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl",
          "pt-safe pb-safe transition-transform duration-200 ease-out",
          "md:z-40 md:w-64 md:max-w-none md:translate-x-0 md:shadow-none",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-5">
          <BrandLogo size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight">Tiktiki</p>
            <p className="truncate text-[11px] font-medium tracking-wider text-primary uppercase">
              {role === "user" ? "Vehicle Tracker" : `${ROLE_LABEL[role]} Panel`}
            </p>
          </div>
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close navigation"
            className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground md:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="scrollbar-thin h-full overflow-y-auto px-3 py-5">
            {NAV[role].map((group, i) => (
              <div key={group.title}>
                {i > 0 && <Separator className="my-5" />}
                {group.collapsible ? (
                  <CollapsibleSection group={group} pathname={pathname} role={role} />
                ) : (
                  <NavSection group={group} pathname={pathname} role={role} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* User menu */}
        <div ref={menuRef} className="relative shrink-0 border-t border-sidebar-border p-3">
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute right-3 bottom-[calc(100%-4px)] left-3 z-50 space-y-1 rounded-xl border bg-popover p-2 text-popover-foreground shadow-xl"
            >
              <p className="px-2 pt-1 text-[10px] font-bold tracking-[0.16em] text-muted-foreground uppercase">
                Theme
              </p>
              <ThemeSegmented className="mb-1" />
              {settingsHref && (
                <Link prefetch={false}
                  href={settingsHref}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium hover:bg-accent"
                >
                  <Settings className="size-4 text-muted-foreground" />
                  Settings
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </motion.div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-full items-center gap-3 rounded-xl border border-sidebar-border p-2.5 text-left transition hover:bg-sidebar-accent"
          >
            <Avatar className="size-9">
              {user?.image && <AvatarImage src={user.image} alt={name} />}
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                {getInitials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {ROLE_LABEL[role]}
              </p>
            </div>
            <ChevronUp
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                !menuOpen && "rotate-180",
              )}
            />
          </button>
        </div>
      </aside>
    </>
  );
}

function NavSection({
  group,
  pathname,
  role,
}: {
  group: NavGroup;
  pathname: string;
  role: Role;
}) {
  return (
    <section>
      <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.16em] text-muted-foreground/80 uppercase">
        {group.title}
      </p>
      <nav className="space-y-1">
        {group.items.map((item) => {
          const active = isNavActive(pathname, item);
          const Icon = item.icon;
          return (
            <Link prefetch={false}
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-sidebar-accent text-primary"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              {active && (
                <motion.div
                  layoutId={`${role}-sidebar-active`}
                  className="absolute left-0 h-6 w-1 rounded-r-full bg-primary"
                />
              )}
              <Icon
                className={cn(
                  "size-4.5 shrink-0",
                  active
                    ? "text-primary"
                    : "text-muted-foreground/70 group-hover:text-foreground",
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

/** Sultan-style collapsible group (Reports): parent button + indented child list. */
function CollapsibleSection({
  group,
  pathname,
  role,
}: {
  group: NavGroup;
  pathname: string;
  role: Role;
}) {
  const activeChild = group.items.some((i) => isNavActive(pathname, i));
  const [open, setOpen] = useState(activeChild);

  useEffect(() => {
    if (activeChild) setOpen(true);
  }, [activeChild]);

  const Icon = group.icon;

  return (
    <section>
      <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.16em] text-muted-foreground/80 uppercase">
        {group.title}
      </p>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
          activeChild
            ? "bg-sidebar-accent text-primary"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
        )}
      >
        {activeChild && (
          <motion.div
            layoutId={`${role}-sidebar-active`}
            className="absolute left-0 h-6 w-1 rounded-r-full bg-primary"
          />
        )}
        {Icon && (
          <Icon
            className={cn(
              "size-4.5 shrink-0",
              activeChild ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground",
            )}
          />
        )}
        <span className="flex-1 text-left">{group.title}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="scrollbar-thin mt-1 ml-4 max-h-80 overflow-y-auto overscroll-contain border-l border-sidebar-border pl-2">
          <nav className="space-y-0.5 pr-1">
            {group.items.map((item) => {
              const active = isNavActive(pathname, item);
              const ItemIcon = item.icon;
              return (
                <Link prefetch={false}
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-all",
                    active
                      ? "bg-sidebar-accent text-primary"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                  )}
                >
                  <ItemIcon
                    className={cn(
                      "size-3.5 shrink-0",
                      active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </section>
  );
}
