"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Search,
  UserPlus,
  Users,
  UserRound,
  Dumbbell,
  Package,
  PackagePlus,
  Ticket,
  Sparkles,
  ShoppingCart,
  Undo2,
  QrCode,
  HelpCircle,
  Send,
  Snowflake,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { pagesMetadata } from "@/lib/config/pages";
import { useAppSelector } from "@/lib/hooks";
import { toPermissionRole } from "@/lib/config/roles";
import { getMembers } from "@/lib/data/member";
import { getUsers } from "@/lib/data/users";
import { getNonUserPackages } from "@/lib/data/non-user-packages";
import { getPackages } from "@/lib/data/package";
import { useDebounce } from "@/hooks/useDebounce";
import { tutorialSections } from "@/lib/tutorials/tutorial-data";
import { useWalkthrough } from "@/lib/tutorials/walkthrough-context";
import type { Member } from "@/components/ui/members/columns";
import type { Package as PackageType } from "@/components/ui/packages/columns";
import { AddNonMemberPackage, OpenGymSubscribeDialog } from "@/components/ui/dialogs/lazy";

type PendingMember = {
  id: string;
  name: string;
  phone: string;
  email?: string;
};

type NonMemberPackageHit = {
  id: string;
  name: string;
  phone: string;
  packageName: string;
};

type PaletteAction = {
  id: string;
  label: string;
  keywords: string;
  icon: typeof Search;
  run: () => void;
};

/** The search window itself; command-palette.tsx loads it on first use. */
export function CommandPalettePanel({
  open,
  onOpenChange: setOpen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const user = useAppSelector((state) => state.auth.user);
  const permissionRole = toPermissionRole(user?.role as string | undefined);
  // Front-desk actions and member search are for operational staff only.
  const hasFrontDesk =
    permissionRole === "management" || permissionRole === "branch_admin";
  const { startTutorial, openHelpModal } = useWalkthrough();
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [nonMembers, setNonMembers] = useState<PendingMember[]>([]);
  const [nonMemberPackages, setNonMemberPackages] = useState<
    NonMemberPackageHit[]
  >([]);
  const [searching, setSearching] = useState(false);
  const [packages, setPackages] = useState<PackageType[]>([]);
  const [addPackageOpen, setAddPackageOpen] = useState(false);
  const [addNonMemberPackageOpen, setAddNonMemberPackageOpen] = useState(false);
  const debouncedQuery = useDebounce(query, 250);

  const tutorialScenariosList = useMemo(() => {
    return tutorialSections.flatMap((section) =>
      section.scenarios
        .filter(
          (scenario) =>
            permissionRole && scenario.roles.includes(permissionRole)
        )
        .map((scenario) => ({ ...scenario, sectionTitle: section.title }))
    );
  }, [permissionRole]);

  const pages = useMemo(
    () =>
      pagesMetadata.navMain.flatMap((group) =>
        group.items
          .filter(
            (item) => permissionRole && item.roles.includes(permissionRole)
          )
          .map((item) => ({ ...item, group: group.title }))
      ),
    [permissionRole]
  );

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router, setOpen]
  );

  const ensurePackages = useCallback(() => {
    if (packages.length > 0) return;
    getPackages()
      .then(setPackages)
      .catch(() => setPackages([]));
  }, [packages.length]);

  const actions = useMemo<PaletteAction[]>(
    () => !hasFrontDesk ? [] : [
      {
        id: "register-member",
        label: "Register member",
        keywords: "register signup new member create account add user onboard",
        icon: UserPlus,
        run: () => go("/dashboard/our-members?register=1"),
      },
      {
        id: "open-gym-drop-in",
        label: "Open gym drop-in",
        keywords: "open gym dropin drop-in day pass walk in walkin add drop in pass entry single session",
        icon: Dumbbell,
        run: () => go("/dashboard/scans-monitor?action=drop-in"),
      },
      {
        id: "subscribe-open-gym",
        label: "Subscribe to open gym",
        keywords: "subscribe to open gym subscribe open gym membership package open gym subscription recurring open gym",
        icon: Package,
        run: () => go("/dashboard/scans-monitor?action=subscribe"),
      },
      {
        id: "guest-package",
        label: "Guest package",
        keywords: "guest package visitor day pass guest pass visitor pass add guest drop in",
        icon: Ticket,
        run: () => go("/dashboard/scans-monitor?action=guest"),
      },
      {
        id: "add-package",
        label: "Add package",
        keywords: "add package subscribe member assign package package subscribe assign membership buy package",
        icon: PackagePlus,
        run: () => {
          setOpen(false);
          ensurePackages();
          setAddPackageOpen(true);
        },
      },
      {
        id: "add-package-non-member",
        label: "Add package to non member",
        keywords:
          "add package to non member add non member package add non-member package pending guest non-member nonuser assign non-user package",
        icon: UserRound,
        run: () => {
          setOpen(false);
          ensurePackages();
          setAddNonMemberPackageOpen(true);
        },
      },
      {
        id: "schedule-class",
        label: "Schedule a class",
        keywords: "schedule a class schedule class create class book a class book class new class calendar timetable session",
        icon: CalendarDays,
        run: () => go("/dashboard/schedule"),
      },
      {
        id: "pos-checkout",
        label: "Retail POS Checkout",
        keywords: "retail pos checkout point of sale scan barcode sell product store shopping cart complete order water shake",
        icon: ShoppingCart,
        run: () => go("/dashboard/checkout"),
      },
      {
        id: "process-refunds",
        label: "Process refunds & cash out",
        keywords: "process refund member refund refund cash out cashout till petty cash return money cancel subscription",
        icon: Undo2,
        run: () => go("/dashboard/refunds"),
      },
      {
        id: "generate-qr",
        label: "Generate QR codes",
        keywords: "generate qr codes qr code static qr class qr turnstile entry entrance kiosk print qr",
        icon: QrCode,
        run: () => go("/dashboard/qr-codes"),
      },
      {
        id: "find-members",
        label: "Search members",
        keywords: "find members our members panel search people member directory profile attendance credits",
        icon: Users,
        run: () => go("/dashboard/our-members"),
      },
      {
        id: "find-non-members",
        label: "Search non members & requests",
        keywords:
          "find non members pending requests member requests non-member app signups approve users triage",
        icon: UserRound,
        run: () => go("/dashboard/member-requests"),
      },
      {
        id: "support-tickets",
        label: "Support tickets",
        keywords: "support tickets tickets helpdesk issues complaints inquiries staff notes",
        icon: Ticket,
        run: () => go("/dashboard/tickets"),
      },
      {
        id: "package-freezes",
        label: "Package freezes & requests",
        keywords:
          "package freezes freeze requests unfreeze pause subscription hold package member freeze pending freeze requests",
        icon: Snowflake,
        run: () => go("/dashboard/package-freezes"),
      },
    ],
    [ensurePackages, go, hasFrontDesk, setOpen]
  );

  useEffect(() => {
    if (!open) {
      setQuery("");
      setMembers([]);
      setNonMembers([]);
      setNonMemberPackages([]);
      return;
    }
    if (hasFrontDesk) ensurePackages();
  }, [open, ensurePackages, hasFrontDesk]);

  useEffect(() => {
    const term = debouncedQuery.trim();
    if (!open || term.length < 2 || !hasFrontDesk) {
      setMembers([]);
      setNonMembers([]);
      setNonMemberPackages([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    Promise.allSettled([
      getMembers(term, 1, 8, undefined, undefined, "list"),
      getUsers(term, 1, 8),
      getNonUserPackages(term, 1, 8),
    ])
      .then(([membersResult, usersResult, packagesResult]) => {
        if (cancelled) return;

        setMembers(
          membersResult.status === "fulfilled" ? membersResult.value.data : []
        );

        if (usersResult.status === "fulfilled") {
          setNonMembers(
            usersResult.value.data.map(
              (user: {
                _id?: string;
                id?: string;
                name: string;
                phoneNumber?: string;
                phone?: string;
                email?: string;
              }) => ({
                id: user._id ?? user.id ?? "",
                name: user.name,
                phone: user.phoneNumber ?? user.phone ?? "",
                email: user.email,
              })
            )
          );
        } else {
          setNonMembers([]);
        }

        if (packagesResult.status === "fulfilled") {
          setNonMemberPackages(
            packagesResult.value.data.map(
              (pkg: {
                _id?: string;
                name: string;
                phoneNumber?: string;
                pkgId?: { name?: string };
              }) => ({
                id: pkg._id ?? `${pkg.name}-${pkg.phoneNumber}`,
                name: pkg.name,
                phone: pkg.phoneNumber ?? "",
                packageName: pkg.pkgId?.name ?? "Package",
              })
            )
          );
        } else {
          setNonMemberPackages([]);
        }
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, open, hasFrontDesk]);

  const memberRequestsHref = (term: string) =>
    `/dashboard/member-requests?searchString=${encodeURIComponent(term)}&page=1`;

  return (
    <>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search"
        description="Jump to a page, member, non-member, tutorial, or front-desk action"
      >
        <CommandInput
          placeholder="Search actions, members, tutorials, or pages..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>
            {searching
              ? "Searching members and non-members..."
              : "No results found."}
          </CommandEmpty>
          <CommandGroup heading="Actions">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <CommandItem
                  key={action.id}
                  value={`${action.label} ${action.keywords}`}
                  onSelect={action.run}
                >
                  <Icon />
                  {action.label}
                </CommandItem>
              );
            })}
            <CommandItem
              key="browse-tutorials"
              value="browse tutorials interactive guides help walkthrough"
              onSelect={() => {
                setOpen(false);
                openHelpModal();
              }}
            >
              <Sparkles />
              Browse all tutorials & guides
            </CommandItem>
          </CommandGroup>
          {members.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Members">
                {members.map((member) => (
                  <CommandItem
                    key={member.id}
                    value={`member ${member.name} ${member.phone}`}
                    onSelect={() => go(`/dashboard/our-members/${member.id}`)}
                  >
                    <Users />
                    <span className="truncate">{member.name}</span>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">
                      {member.phone}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          {nonMembers.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Non-members">
                {nonMembers.map((person) => (
                  <CommandItem
                    key={person.id || `${person.name}-${person.phone}`}
                    value={`non member pending ${person.name} ${person.phone} ${person.email ?? ""}`}
                    onSelect={() =>
                      go(
                        memberRequestsHref(
                          person.phone || person.name || debouncedQuery.trim()
                        )
                      )
                    }
                  >
                    <UserRound />
                    <span className="truncate">{person.name}</span>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">
                      {person.phone}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          {nonMemberPackages.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Non-member packages">
                {nonMemberPackages.map((pkg) => (
                  <CommandItem
                    key={pkg.id}
                    value={`non member package ${pkg.name} ${pkg.phone} ${pkg.packageName}`}
                    onSelect={() =>
                      go(memberRequestsHref(pkg.phone || pkg.name))
                    }
                  >
                    <Package />
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{pkg.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {pkg.packageName}
                      </div>
                    </div>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">
                      {pkg.phone}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          <CommandSeparator />
          <CommandGroup heading="Tutorials & Guides">
            {tutorialScenariosList.map((scenario) => {
              const Icon = scenario.icon;
              return (
                <CommandItem
                  key={scenario.id}
                  value={`tutorial guide ${scenario.title} ${scenario.subtitle} ${scenario.sectionTitle} ${(scenario.keywords ?? []).join(" ")}`}
                  onSelect={() => {
                    setOpen(false);
                    startTutorial(scenario.id);
                  }}
                >
                  {Icon && <Icon />}
                  <div className="flex flex-col min-w-0">
                    <span className="truncate">{scenario.title}</span>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {scenario.subtitle}
                    </span>
                  </div>
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Pages">
            {pages.map((page) => {
              const Icon = page.icon;
              return (
                <CommandItem
                  key={page.url}
                  value={`${page.title} ${page.group} page`}
                  onSelect={() => go(page.url)}
                >
                  {Icon && <Icon />}
                  {page.title}
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
      <OpenGymSubscribeDialog
        packages={packages}
        hideTrigger
        mode="all"
        open={addPackageOpen}
        onOpenChange={setAddPackageOpen}
      />
      <AddNonMemberPackage
        packages={packages}
        hideTrigger
        open={addNonMemberPackageOpen}
        onOpenChange={setAddNonMemberPackageOpen}
      />
    </>
  );
}
