"use client";

import { useEffect, useState, useCallback, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import type { RootState } from "@/lib/store/store";
import {
  logoutCoach,
  addNotification,
  setNotifications,
  markAllNotificationsRead,
} from "@/lib/store/features/coachSlice";
import { useCoachApi } from "@/hooks/useCoachApi";
import { Socket } from "socket.io-client";
import { createTmsSocket } from "@/lib/socket";
import {
  getCoachNotifications,
  markCoachNotificationsRead,
} from "@/lib/data/coach-portal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Users,
  Bell,
  Calendar,
  LogOut,
  ScanLine,
  Ticket,
  Home,
  Settings,
  MoreHorizontal,
  Mail,
  HelpCircle,
  Award,
  GraduationCap,
} from "lucide-react";
import { NotificationPanel } from "@/components/coach/NotificationPanel";
import { HelpButton } from "@/components/tutorials/help-button";
import { useWalkthrough } from "@/lib/tutorials/walkthrough-context";
import { MailNotificationListener } from "@/components/mailing/MailNotificationListener";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { canAccessPtReport, getCoachExtraScansCategories } from "@/lib/config/roles";

import { logoutCoachAction } from "@/lib/actions/coach-auth-actions";
import { clearClientToken } from "@/lib/client-token";

interface CoachNewPackagePayload {
  memberId?: string;
  memberName: string;
  packageName: string;
  classesTotal: number;
  createdAt: string;
}

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  match: (path: string) => boolean;
  dataWalkthrough?: string;
};

function titleForPath(pathname: string, items: NavItem[]): string {
  const hit = items.find((n) => n.match(pathname));
  if (hit) return hit.label;
  if (pathname.startsWith("/coach/clients/")) return "Client";
  if (pathname.startsWith("/coach/settings")) return "Settings";
  if (pathname.startsWith("/coach/scans")) return "Scans Monitor";
  if (pathname.startsWith("/coach/mailing")) return "Mailing";
  if (pathname.startsWith("/coach/reports")) return "PT Reports";
  return "Coach Portal";
}

export function CoachDashboardShell({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const coachApi = useCoachApi();
  const { openHelpModal } = useWalkthrough();

  const {
    coachId,
    name,
    email,
    phoneNumber,
    role,
    notifications,
    hasPtSessions,
    hasScheduledClasses,
    scansCategories,
    canViewPtReports: hasPtPrivilege,
    token,
    capabilitiesLoaded,
  } = useAppSelector((state: RootState) => state.coach);

  const canViewPtReports = canAccessPtReport({
    role,
    name,
    email,
    phoneNumber,
    coachId,
    canViewPtReports: hasPtPrivilege,
  });

  const isShadowCoach = role === "shadow_coach";
  const hasExtraCategoryScans = (scansCategories && scansCategories.length > 0) ||
    getCoachExtraScansCategories({ role, name, email, phoneNumber, coachId }).length > 0;
  const hasScansMonitorAccess = !isShadowCoach && (hasScheduledClasses || hasPtSessions || hasExtraCategoryScans);

  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Capability guard: prevent direct navigation to unsupported coach sections
  useEffect(() => {
    if (!capabilitiesLoaded) return;

    if (pathname === "/coach/clients" && !hasPtSessions) {
      toast.error("Personal Training is not enabled for your account");
      router.replace("/coach/today");
    } else if (
      pathname.startsWith("/coach/clients/") &&
      !hasPtSessions &&
      !hasScheduledClasses
    ) {
      toast.error("Client profiles are not enabled for your account");
      router.replace("/coach/today");
    } else if (
      pathname.startsWith("/coach/schedule") &&
      !hasScheduledClasses &&
      role !== "shadow_coach"
    ) {
      toast.error("Scheduled Classes are not enabled for your account");
      router.replace("/coach/today");
    } else if (
      pathname.startsWith("/coach/scans") &&
      (!hasScansMonitorAccess || isShadowCoach)
    ) {
      toast.error("Scans monitor is not enabled for your account");
      router.replace("/coach/today");
    } else if (
      pathname.startsWith("/coach/managing/shadow-coaches") &&
      role !== "managing_coach" &&
      role !== "management" &&
      role !== "branch_admin"
    ) {
      toast.error("Shadow coach management is not enabled for your account");
      router.replace("/coach/today");
    } else if (pathname.startsWith("/coach/mailing") && role !== "managing_coach") {
      toast.error("Mailing dashboard is not enabled for your account");
      router.replace("/coach/today");
    } else if (pathname.startsWith("/coach/reports") && !canViewPtReports) {
      toast.error("PT Reports are not enabled for your account");
      router.replace("/coach/today");
    }
  }, [
    pathname,
    hasPtSessions,
    hasScheduledClasses,
    role,
    canViewPtReports,
    capabilitiesLoaded,
    router,
  ]);

  const unreadCount = (notifications as { read: boolean }[]).filter((n) => !n.read).length;
  const mailUnreadCount = useAppSelector((state: RootState) => state.mail.unreadCount);

  useEffect(() => {
    if (!coachId) return;

    const socket: Socket = createTmsSocket(token);

    socket.on("connect", () => {
      socket.emit("coach:joinRoom", coachId);
    });

    socket.on("coach:newPackage", (payload: CoachNewPackagePayload) => {
      dispatch(addNotification(payload));
      toast(`New package assigned to ${payload.memberName}`);
    });

    socket.on("coach:classAssignment", (payload: any) => {
      dispatch(
        addNotification({
          id: payload.id || `ca-${Date.now()}`,
          type: "class_assignment",
          title: payload.title || "Class Assignment",
          message: payload.message || `You have been assigned to shadow ${payload.classTitle || "a class"}`,
          scheduledClassId: payload.scheduledClassId,
          classTitle: payload.classTitle,
          startTime: payload.startTime,
          endTime: payload.endTime,
          locationName: payload.locationName,
          leadCoachName: payload.leadCoachName,
          createdAt: payload.createdAt || new Date().toISOString(),
        })
      );
      toast.success(payload.title || `You have been assigned to shadow ${payload.classTitle || "a class"}`);
    });

    return () => {
      socket.disconnect();
    };
  }, [coachId, token, dispatch]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const items = await getCoachNotifications(coachApi);
        if (!cancelled) dispatch(setNotifications(items));
      } catch {
        /* keep persisted/socket notifications */
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [coachApi, dispatch]);

  const handleLogout = useCallback(async () => {
    try {
      await logoutCoachAction();
    } finally {
      clearClientToken();
      dispatch(logoutCoach());
      router.replace("/login");
    }
  }, [dispatch, router]);

  const openNotifications = async () => {
    setNotifOpen(true);
    dispatch(markAllNotificationsRead());
    try {
      await markCoachNotificationsRead(coachApi);
    } catch {
      /* ignore */
    }
  };

  const primaryNav: NavItem[] = [
    {
      href: "/coach/today",
      label: "Today",
      icon: Home,
      match: (p) => p.startsWith("/coach/today") || p === "/coach" || p === "/coach/dashboard",
      dataWalkthrough: "coach-nav-today",
    },
    ...(role === "shadow_coach"
      ? [
          {
            href: "/coach/my-checklist",
            label: "My Checklist",
            icon: GraduationCap,
            match: (p: string) => p.startsWith("/coach/my-checklist"),
            dataWalkthrough: "coach-nav-my-checklist",
          },
        ]
      : []),
    ...(hasPtSessions
      ? [
          {
            href: "/coach/clients",
            label: "Clients",
            icon: Users,
            match: (p: string) => p.startsWith("/coach/clients"),
            dataWalkthrough: "coach-nav-clients",
          },
        ]
      : []),
    ...(hasScansMonitorAccess
      ? [
          {
            href: "/coach/scans",
            label: "Scans Monitor",
            icon: ScanLine,
            match: (p: string) => p.startsWith("/coach/scans"),
            dataWalkthrough: "coach-nav-scans",
          },
        ]
      : []),
    ...(hasScheduledClasses || role === "shadow_coach"
      ? [
          {
            href: "/coach/schedule",
            label: "Schedule",
            icon: Calendar,
            match: (p: string) => p.startsWith("/coach/schedule"),
            dataWalkthrough: "coach-nav-schedule",
          },
        ]
      : []),
  ];

  const canManageShadowCoaches =
    role === "managing_coach" || role === "management" || role === "branch_admin";

  const moreItems: NavItem[] = [
    ...(canManageShadowCoaches
      ? [
          {
            href: "/coach/managing/shadow-coaches",
            label: "Shadow Coaches",
            icon: GraduationCap,
            match: (p: string) => p.startsWith("/coach/managing/shadow-coaches"),
            dataWalkthrough: "coach-nav-shadow-coaches",
          },
        ]
      : []),
    ...(role === "managing_coach"
      ? [
          {
            href: "/coach/mailing",
            label: "Mailing",
            icon: Mail,
            match: (p: string) => p.startsWith("/coach/mailing"),
            dataWalkthrough: "coach-nav-mailing",
          },
          ...(canViewPtReports
            ? [
                {
                  href: "/coach/reports/pt-achievement",
                  label: "PT Reports",
                  icon: Award,
                  match: (p: string) => p.startsWith("/coach/reports"),
                  dataWalkthrough: "coach-nav-pt-reports",
                },
              ]
            : []),
        ]
      : []),
    {
      href: "/coach/tickets",
      label: "Tickets",
      icon: Ticket,
      match: (p) => p.startsWith("/coach/tickets"),
      dataWalkthrough: "coach-nav-tickets",
    },
    {
      href: "/coach/settings",
      label: "Settings",
      icon: Settings,
      match: (p) => p.startsWith("/coach/settings"),
      dataWalkthrough: "coach-nav-settings",
    },
  ];

  const allNav = [...primaryNav, ...moreItems];
  const pageTitle = titleForPath(pathname, allNav);

  const SidebarNav = (
    <nav className="flex flex-col gap-1 p-4">
      {allNav.map(({ href, label, icon: Icon, match, dataWalkthrough }) => {
        const isMailing = href.startsWith("/coach/mailing");
        return (
          <Link
            key={href}
            href={href}
            data-walkthrough={dataWalkthrough}
            className={cn(
              "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              match(pathname)
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="h-5 w-5" />
              <span className="truncate">{label}</span>
            </div>
            {isMailing && mailUnreadCount > 0 && (
              <span className="ml-auto flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground leading-none">
                {mailUnreadCount > 9 ? "9+" : mailUnreadCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {role === "managing_coach" && <MailNotificationListener />}
      <aside
        data-walkthrough="coach-sidebar"
        className="hidden md:flex md:w-56 md:flex-col shrink-0 border-r"
      >
        <div className="border-b p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Coach Portal
          </p>
          <p className="truncate font-semibold">{name ?? "Coach"}</p>
        </div>
        {SidebarNav}
        <div className="mt-auto border-t p-4">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <div className="min-w-0 flex-1">
            <span className="text-sm font-semibold">{pageTitle}</span>
          </div>
          <HelpButton className="shrink-0" data-walkthrough="coach-help-btn" />
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={openNotifications}
            aria-label="Notifications"
            data-walkthrough="coach-notif-btn"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <Badge className="absolute -top-1 -right-1 h-4 w-4 p-0 text-[10px] flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </Badge>
            )}
          </Button>
        </header>

        <main className="flex-1 overflow-y-auto p-4">{children}</main>

        <nav className="md:hidden flex shrink-0 border-t bg-background">
          {primaryNav.map(({ href, label, icon: Icon, match }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2 text-xs transition-colors",
                match(pathname) ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </Link>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2 text-xs transition-colors",
              moreItems.some((i) => i.match(pathname))
                ? "text-primary"
                : "text-muted-foreground"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
            <SheetDescription className="sr-only">
              Additional coach dashboard navigation options
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-1 px-4 pb-6">
            {moreItems.map(({ href, label, icon: Icon, match }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium",
                  match(pathname) ? "bg-muted" : "hover:bg-muted/60"
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            ))}
            <Button
              variant="ghost"
              className="justify-start gap-3"
              onClick={() => {
                setMoreOpen(false);
                openHelpModal();
              }}
            >
              <HelpCircle className="h-5 w-5 text-primary" />
              Guides & Walkthroughs
            </Button>
            <Button
              variant="ghost"
              className="mt-2 justify-start gap-3 text-destructive hover:text-destructive"
              onClick={handleLogout}
            >
              <LogOut className="h-5 w-5" />
              Logout
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={notifOpen} onOpenChange={setNotifOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription className="sr-only">
              Coach notifications panel
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            <NotificationPanel onSelect={() => setNotifOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
