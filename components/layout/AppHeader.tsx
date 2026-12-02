"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LogOut, Menu, Settings } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { ROLE_LABEL, getInitials, getPageTitle, type Role } from "@/lib/nav";
import { useAuthStore } from "@/store/auth";

type Props = {
  role: Role;
  onMenuClick: () => void;
};

export function AppHeader({ role, onMenuClick }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const title = getPageTitle(pathname, role);
  const name = user?.name || user?.organization_name || "Tiktiki User";
  const org = user?.organization_name || ROLE_LABEL[role];
  const notificationsHref =
    role === "user" ? "/user/notifications" : role === "admin" ? "/admin/notifications" : null;

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const avatar = (
    <Avatar className="size-8">
      {user?.image && <AvatarImage src={user.image} alt={name} />}
      <AvatarFallback className="bg-primary text-[11px] font-semibold text-primary-foreground">
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );

  const bell = notificationsHref ? (
    <Button variant="ghost" size="icon" className="relative size-9 rounded-xl" asChild>
      <Link prefetch={false} href={notificationsHref} aria-label="Notifications">
        <Bell className="size-4.5" />
      </Link>
    </Button>
  ) : null;

  const userMenu = (trigger: React.ReactNode) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {role === "user" && (
          <DropdownMenuItem asChild>
            <Link prefetch={false} href="/user/settings">
              <Settings className="size-4" /> Settings
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={handleLogout}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <header className="z-30 shrink-0 border-b bg-card/95 pt-safe backdrop-blur supports-[backdrop-filter]:bg-card/80">
      {/* Mobile */}
      <div className="flex h-14 items-center gap-2 px-3 md:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-xl"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm leading-tight font-semibold">{title}</p>
          <p className="truncate text-[10px] text-muted-foreground">{org}</p>
        </div>
        <ThemeToggle />
        {bell}
        {userMenu(
          <button type="button" className="rounded-full" aria-label="Account">
            {avatar}
          </button>,
        )}
      </div>

      {/* Desktop */}
      <div className="hidden h-16 items-center gap-2 px-4 md:flex md:px-6">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="text-muted-foreground">{ROLE_LABEL[role]}</span>
          <span className="text-muted-foreground/50">/</span>
          <span className="truncate font-semibold">{title}</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          {bell}
          <Separator orientation="vertical" className="mx-2 !h-7" />
          {userMenu(
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-xl p-1 pr-2 transition hover:bg-accent"
            >
              {avatar}
              <div className="hidden min-w-0 text-left lg:block">
                <p className="max-w-40 truncate text-sm leading-tight font-semibold">
                  {name}
                </p>
                <p className="max-w-40 truncate text-[11px] text-muted-foreground">
                  {org}
                </p>
              </div>
            </button>,
          )}
        </div>
      </div>
    </header>
  );
}
