"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  ChevronDown,
  FileCheck2,
  Hamburger,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { logout } from "@/app/(auth)/actions";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  time: string;
  href?: string;
  read?: boolean;
};

export function AppShell({
  role,
  name,
  children,
}: {
  role: "Borrower" | "Administrator";
  name: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState(false);
  const [loadedNotifications, setLoadedNotifications] = useState<AppNotification[]>([]);
  const notificationsFetchedAt = useRef(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setNotificationOpen(false);
      setUserMenuOpen(false);
      setMobileMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) mobileCloseButtonRef.current?.focus();
  }, [mobileMenuOpen]);

  const nav: NavItem[] =
    role === "Borrower"
      ? [
          { label: "Overview", href: "/borrower/dashboard", icon: LayoutDashboard },
          { label: "Verification", href: "/borrower/verification", icon: FileCheck2 },
          { label: "My loans", href: "/borrower/loans", icon: WalletCards },
          { label: "Co-maker requests", href: "/borrower/co-makers", icon: UsersRound },
          { label: "Profile", href: "/borrower/profile", icon: Settings },
        ]
      : [
          { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard },
          { label: "Verifications", href: "/admin/verifications", icon: FileCheck2 },
          { label: "Loan records", href: "/admin/loans", icon: WalletCards },
          { label: "Borrowers", href: "/admin/borrowers", icon: UsersRound },
        ];

  const [readNotificationIds, setReadNotificationIds] = useState(() => new Set<string>());
  const notifications = loadedNotifications.map((notification) => ({
    ...notification,
    read: notification.read || readNotificationIds.has(notification.id),
  }));
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const markNotificationsRead = (ids: string[]) => {
    setReadNotificationIds((current) => new Set([...current, ...ids]));
  };

  const openNotifications = () => {
    const nextOpen = !notificationOpen;
    setNotificationOpen(nextOpen);
    setUserMenuOpen(false);
    if (!nextOpen || notificationLoading || Date.now() - notificationsFetchedAt.current < 30_000) return;

    setNotificationLoading(true);
    setNotificationError(false);
    fetch("/api/notifications")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load notifications");
        return response.json() as Promise<AppNotification[]>;
      })
      .then((items) => {
        notificationsFetchedAt.current = Date.now();
        setLoadedNotifications(items);
      })
      .catch(() => setNotificationError(true))
      .finally(() => setNotificationLoading(false));
  };

  return (
    <div
      className="min-h-screen bg-[#f8fafc] transition-[grid-template-columns] duration-200 lg:grid"
      style={{ gridTemplateColumns: sidebarCollapsed ? "80px minmax(0, 1fr)" : "272px minmax(0, 1fr)" }}
    >
      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#101828]/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`min-h-screen flex-col border-r border-[#dce6f2] bg-[#f7faff] px-4 py-6 lg:sticky lg:top-0 lg:z-40 lg:flex lg:h-screen ${sidebarCollapsed ? "lg:px-3" : "lg:px-4"} ${
          mobileMenuOpen ? "fixed inset-y-0 left-0 z-50 flex w-[min(272px,calc(100vw-48px))] shadow-2xl" : "hidden"
        }`}
        role={mobileMenuOpen ? "dialog" : undefined}
        aria-modal={mobileMenuOpen ? "true" : undefined}
        aria-label={mobileMenuOpen ? `${role} navigation menu` : undefined}
      >
        <div className={`mb-6 flex items-center justify-between px-2 ${sidebarCollapsed ? "lg:flex-col lg:gap-2 lg:px-0" : ""}`}>
          <div className="lg:hidden"><Logo /></div>
          <div className="hidden lg:block"><Logo compact={sidebarCollapsed} /></div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            className="hidden size-9 place-items-center rounded-lg text-[#475467] transition-colors hover:bg-[#e7f0ff] hover:text-[#124eaa] lg:grid"
            aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
          <button
            ref={mobileCloseButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-[#475467] hover:bg-[#e7f0ff] hover:text-[#124eaa] lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>
        <p className={`mb-3 mt-6 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[#667085] ${sidebarCollapsed ? "lg:hidden" : ""}`}>
          Workspace
        </p>
        <nav className="grid gap-1" aria-label={`${role} navigation`}>
          {nav.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !==
                `/${role === "Borrower" ? "borrower" : "admin"}/dashboard` &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  setMobileMenuOpen(false);
                  setNotificationOpen(false);
                  setUserMenuOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors ${sidebarCollapsed ? "lg:justify-center lg:px-2" : ""} ${
                  active
                    ? "bg-[#e7f0ff] text-[#124eaa] shadow-[inset_3px_0_0_#175cd3]"
                    : "text-[#344054] hover:bg-[#eef4fc] hover:text-[#124eaa]"
                }`}
              >
                <item.icon className="size-[18px]" aria-hidden="true" />
                <span className={sidebarCollapsed ? "lg:sr-only" : ""}>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-[#dce6f2] pt-4">
          <div className={`flex items-center gap-3 rounded-xl px-2 py-2 ${sidebarCollapsed ? "lg:flex-col lg:px-0" : ""}`}>
            <span className="grid size-10 place-items-center rounded-full bg-[#dbeafe] text-sm font-bold text-[#175cd3]">
              {name.split(" ").map((part) => part[0]).join("").slice(0, 2)}
            </span>
            <div className={`min-w-0 flex-1 ${sidebarCollapsed ? "lg:sr-only" : ""}`}>
              <p className="truncate text-sm font-semibold text-[#101828]">{name}</p>
              <p className="text-xs text-[#667085]">{role}</p>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="grid size-8 place-items-center rounded-lg text-[#667085] hover:bg-[#fef3f2] hover:text-[#b42318]"
                aria-label="Log out"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#e4e7ec] bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8"
        >
          <button
            ref={mobileMenuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-[#344054] hover:bg-[#eef4fc] hover:text-[#124eaa] lg:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            <Hamburger className="size-5" />
          </button>
          <div className="ml-2 mr-auto lg:hidden">
            <Logo />
          </div>
          <div className="hidden lg:flex items-center gap-4">
            <div className="flex flex-col">
              <p className="text-xs font-medium text-[#475467]">{role} portal</p>
              <p className="text-sm font-semibold text-[#1e293b]">
                Good day, {name.split(" ")[0]}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                onClick={openNotifications}
                className="btn btn-ghost relative !size-10 !min-h-10 !p-0"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                aria-expanded={notificationOpen}
              >
                <Bell className="size-5" />
                {unreadCount ? <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full border-2 border-white bg-[#d92d20]" /> : null}
              </button>
              {notificationOpen ? (
                <section className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-xl border border-[#e4e7ec] bg-white shadow-xl" aria-label="Notification list">
                  <header className="flex items-center justify-between border-b border-[#e4e7ec] px-4 py-3">
                    <div><h2 className="text-sm font-bold text-[#101828]">Notifications</h2><p className="text-xs text-[#667085]">{notificationLoading ? "Loading activity..." : unreadCount ? `${unreadCount} unread` : "You're all caught up"}</p></div>
                    {unreadCount ? <button type="button" onClick={() => markNotificationsRead(notifications.map((item) => item.id))} className="text-xs font-bold text-[#175cd3] hover:text-[#0f4fb8]">Mark all read</button> : null}
                  </header>
                   <div className="max-h-80 overflow-y-auto">
                    {notificationError ? (
                      <div className="px-6 py-8 text-center"><p className="text-sm font-semibold text-[#b42318]">Notifications could not be loaded.</p><button type="button" onClick={() => setNotificationOpen(false)} className="mt-2 text-xs font-bold text-[#175cd3]">Close and try again</button></div>
                    ) : notificationLoading ? (
                      <div className="grid gap-3 px-4 py-5" aria-label="Loading notifications"><span className="h-14 animate-pulse rounded-lg bg-[#f2f4f7]" /><span className="h-14 animate-pulse rounded-lg bg-[#f2f4f7]" /></div>
                    ) : notifications.length ? notifications.map((notification) => (
                      <Link
                        key={notification.id}
                        href={notification.href || "#"}
                        onClick={() => {
                          markNotificationsRead([notification.id]);
                          setNotificationOpen(false);
                        }}
                        className={`flex w-full gap-3 border-b border-[#f2f4f7] px-4 py-3 text-left last:border-0 hover:bg-[#f8fafc] ${notification.read ? "bg-white" : "bg-[#eff6ff]"}`}
                      >
                        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.read ? "bg-[#d0d5dd]" : "bg-[#175cd3]"}`} />
                        <span className="min-w-0"><strong className="block text-sm text-[#101828]">{notification.title}</strong><span className="mt-0.5 block text-xs leading-5 text-[#475467]">{notification.message}</span><span className="mt-1 block text-[11px] text-[#667085]">{notification.time}</span></span>
                      </Link>
                    )) : (
                      <div className="px-6 py-10 text-center">
                        <Bell className="mx-auto size-6 text-[#98a2b3]" aria-hidden="true" />
                        <p className="mt-3 text-sm font-semibold text-[#344054]">No notifications</p>
                        <p className="mt-1 text-xs text-[#667085]">New account activity will appear here.</p>
                      </div>
                    )}
                   </div>
                </section>
              ) : null}
            </div>
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((open) => !open);
                  setNotificationOpen(false);
                }}
                className="flex max-w-[220px] items-center gap-2 rounded-lg px-1.5 py-1.5 text-sm font-semibold text-[#1e293b] hover:bg-[#eef4fc] sm:px-2"
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#eff6ff] text-xs text-[#175cd3]">
                  {name[0]}
                </span>
                <span className="hidden truncate sm:block">{name}</span>
                <ChevronDown className="hidden size-4 shrink-0 sm:block" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-[#e4e7ec] bg-white py-1.5 shadow-xl" role="menu">
                  <div className="border-b border-[#f2f4f7] px-3 py-2 sm:hidden">
                    <p className="truncate text-sm font-semibold text-[#101828]">{name}</p>
                    <p className="text-xs text-[#667085]">{role}</p>
                  </div>
                  <Link
                    href={role === "Borrower" ? "/borrower/profile" : "/admin/dashboard"}
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2 text-sm text-[#344054] hover:bg-[#f8fafc]"
                    role="menuitem"
                  >
                    <Settings className="size-4 text-[#667085]" aria-hidden="true" /> Account
                  </Link>
                  <form action={logout}>
                    <button type="submit" className="flex w-full items-center gap-3 px-3 py-2 text-sm text-[#b42318] hover:bg-[#fef3f2]" role="menuitem">
                      <LogOut className="size-4" aria-hidden="true" /> Log out
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

    </div>
  );
}
