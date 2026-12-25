"use client";

import {
  ArrowLeftRight,
  Bike,
  Siren,
  PanelLeftClose,
  PanelLeftOpen,
  BarChart3,
  Building2,
  Calculator,
  Car,
  ClipboardList,
  FlaskConical,
  Gift,
  Code2,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Medal,
  Megaphone,
  MessagesSquare,
  Settings,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";

import { useAlertsSummary, useAttention, useDeveloperQueueCount, useHandoffsSummary } from "@/lib/admin/hooks";
import { SETTINGS_PATH } from "@/lib/admin/settings-tabs";
import { canAccessSection, getAdminRoles, type AdminRole } from "@/lib/admin-access";
import { cn } from "@/lib/utils";
import { SidebarAccount } from "./account";

/**
 * Grouped navigation. Counts on the right are the things that need a person:
 * licences to review, vehicles to verify, orders nobody has picked up.
 */
type NavItem = { label: string; href: string; icon: LucideIcon; badge?: (a: AttentionCounts) => number | undefined };
type AttentionCounts = {
  licencesAwaitingReview?: number;
  vehiclesPendingVerification?: number;
  ordersAwaitingRiderStale?: number;
  withdrawalsProcessing?: number;
  failedNotifications24h?: number;
  issuesOpen?: number;
  /** Alerts nobody has claimed yet. */
  alertsOpen?: number;
  /** Handoffs waiting on support or still looking for a rider. */
  handoffsWaiting?: number;
  /** Developer teams waiting for a live-access decision. */
  developersWaiting?: number;
};

export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Alerts", href: "/alerts", icon: Siren, badge: (a) => a.alertsOpen },
      { label: "Orders", href: "/orders", icon: ClipboardList, badge: (a) => a.ordersAwaitingRiderStale },
      { label: "Test orders", href: "/test-orders", icon: FlaskConical },
      { label: "Handoffs", href: "/handoffs", icon: ArrowLeftRight, badge: (a) => a.handoffsWaiting },
      { label: "Couriers", href: "/couriers", icon: Bike, badge: (a) => a.licencesAwaitingReview },
      { label: "Rider stats", href: "/rider-stats", icon: Trophy },
      { label: "Vehicles", href: "/vehicles", icon: Car, badge: (a) => a.vehiclesPendingVerification },
      { label: "Support", href: "/support", icon: LifeBuoy, badge: (a) => a.issuesOpen },
      { label: "Messages", href: "/messages", icon: MessagesSquare },
    ],
  },
  {
    title: "People",
    items: [
      { label: "Customers", href: "/customers", icon: Users },
      { label: "Business", href: "/business", icon: Building2 },
      { label: "Developers", href: "/developers", icon: Code2, badge: (a) => a.developersWaiting },
    ],
  },
  {
    title: "Money and growth",
    items: [
      { label: "Finances", href: "/finances", icon: Wallet, badge: (a) => a.withdrawalsProcessing },
      { label: "Messaging", href: "/messaging", icon: Megaphone, badge: (a) => a.failedNotifications24h },
      { label: "Delivery Price", href: "/delivery-price", icon: Calculator },
      { label: "Coupons", href: "/coupons", icon: Ticket },
      { label: "Referrals", href: "/referrals", icon: Gift },
      { label: "Achievements", href: "/achievements", icon: Medal },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Emails", href: "/emails", icon: Mail },
      // Your own account: profile, appearance, password and security tabs.
      { label: "Settings", href: SETTINGS_PATH, icon: Settings },
    ],
  },
];

/** Flat list, kept for anything that still expects the old shape. */
export const SIDEBAR_LINKS = NAV_GROUPS.flatMap((group) => group.items);

/**
 * The one nav item to highlight: the longest href the path sits under, so
 * /dashboard/settings lights up Settings and not Dashboard as well.
 */
export function activeNavHref(
  pathname: string,
  hrefs: string[] = SIDEBAR_LINKS.map((item) => item.href),
): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * `collapsed`: the icon-only rail (desktop). Labels move to a hover tooltip, group
 * titles become a thin divider, and counts shrink to a dot on the icon. The mobile
 * drawer always uses the full list.
 */
export const SidebarNav = ({ onNavigate, collapsed = false }: { onNavigate?: () => void; collapsed?: boolean }) => {
  const pathname = usePathname();
  const [roles, setRoles] = React.useState<AdminRole[] | null>(null);
  React.useEffect(() => setRoles(getAdminRoles()), []);
  const attention = useAttention();
  const alerts = useAlertsSummary();
  const handoffs = useHandoffsSummary();
  const developersWaiting = useDeveloperQueueCount();
  const counts: AttentionCounts = {
    ...((attention.data ?? {}) as AttentionCounts),
    alertsOpen: alerts.data?.open,
    handoffsWaiting: handoffs.data ? handoffs.data.awaitingSupport + handoffs.data.searching : undefined,
    developersWaiting: developersWaiting.data,
  };

  const visible = (href: string) => roles === null || roles.length === 0 || canAccessSection(href, roles);
  const activeHref = activeNavHref(pathname);

  return (
    <nav className={cn(collapsed ? "space-y-3 px-2.5" : "space-y-5 px-3")}>
      {NAV_GROUPS.map((group, groupIndex) => {
        const items = group.items.filter((item) => visible(item.href));
        if (!items.length) return null;
        return (
          <div key={group.title}>
            {collapsed ? (
              groupIndex > 0 ? (
                <span aria-hidden className="mx-auto mb-3 block h-px w-6 bg-line" />
              ) : null
            ) : (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">
                {group.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = item.href === activeHref;
                const badge = item.badge?.(counts);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? (badge ? `${item.label} (${badge})` : item.label) : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex items-center rounded-xl text-sm font-semibold transition-colors",
                        collapsed ? "mx-auto h-11 w-11 justify-center" : "gap-3 px-3 py-2.5",
                        active ? "bg-ink text-card shadow-card" : "text-ink-muted hover:bg-surface hover:text-ink",
                      )}
                    >
                      <Icon size={18} strokeWidth={active ? 2.4 : 2} className="shrink-0" />
                      {collapsed ? (
                        badge ? (
                          <span
                            aria-hidden
                            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-warning ring-2 ring-card"
                          />
                        ) : null
                      ) : (
                        <span className="flex-1 truncate">{item.label}</span>
                      )}
                      {!collapsed && badge ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                            active ? "bg-card/20 text-card" : "bg-warning-soft text-warning",
                          )}
                        >
                          {badge > 99 ? "99+" : badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
};

const COLLAPSE_KEY = "pickriders_admin_sidebar_collapsed";

/**
 * Desktop sidebar that folds to an icon rail, like the storefront admin. The choice is
 * remembered on this device. The toggle lives inside the sidebar, at the top, so the
 * page content can never sit over it. The list scrolls without a visible scrollbar.
 */
export const Sidebar = () => {
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* storage blocked: start expanded */
    }
  }, []);
  const toggle = () =>
    setCollapsed((value) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, value ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !value;
    });

  return (
    <aside
      className={cn(
        "sticky left-0 top-[4.5rem] flex h-[calc(100vh-4.5rem)] flex-col border-r border-line bg-card transition-[width] duration-200",
        collapsed ? "w-[4.5rem]" : "w-[15.5rem]",
      )}
    >
      <div className={cn("flex shrink-0 pb-2 pt-4", collapsed ? "justify-center px-2.5" : "justify-end px-3")}>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid h-9 w-9 place-items-center rounded-xl text-ink-faint transition-colors hover:bg-surface hover:text-ink"
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <SidebarNav collapsed={collapsed} />
      </div>
      <SidebarAccount collapsed={collapsed} />
    </aside>
  );
};
