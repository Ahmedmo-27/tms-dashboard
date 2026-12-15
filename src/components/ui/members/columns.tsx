import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "../button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { EditMemberDialog } from "@/components/ui/dialogs/members/edit-member-dialog";
import { MemberNotesButton } from "@/components/ui/members/member-notes-button";

export type AdjustmentRecord = {
  date: string;
  reason?: string;
  attendanceDate?: string;
  className?: string;
  packageName?: string;
  pkgId?: string;
  amount: number;
  type: "ADD" | "DEDUCT";
  source:
    | "BOOKING"
    | "PT_ATTENDANCE"
    | "SPACE_WALK"
    | "ADMIN"
    | "COACH"
    | "ATTENDANCE"
    | "MEMBER_CANCELLATION"
    | "FRONTDESK_CANCELLATION";
};

export type FreezeHistory = {
  startDate: string;
  endDate?: string;
  durationDays: number;
  type: "STANDARD" | "EXTRA" | "ADMIN";
  reason?: string;
  approvedBy?: string | { _id: string; name: string };
  createdAt?: string;
};

export type FreezeInfo = {
  isFrozen: boolean;
  freezeStartDate?: string;
  freezeEndDate?: string;
  allowedFreezeDays: number;
  usedFreezeDays: number;
  extraFreezeDaysApproved: number;
  freezeHistory?: FreezeHistory[];
};

export type OpenGymInvitation = {
  guestName: string;
  guestPhone: string;
  usedAt: string;
  /** The guest's check-in row in the open gym list. */
  dayId: string;
  rowId: string;
};

export type MemberPackage = {
  _id: string;
  name: string;
  pkgStartDate: string;
  pkgEndDate: string;
  status: string;
  remainingClasses: number;
  /** Catalog category, and whether the catalog package also opens classes. */
  category?: string;
  includesClasses?: boolean;
  adjustmentHistory: AdjustmentRecord[];
  attendance: { className: string; attendanceDate: string }[];
  freezeInfo?: FreezeInfo;
  price?: number;
  /** Id of this subscription; `_id` is the catalog package and can repeat. */
  memberPackageId?: string;
  invitationsTotal?: number;
  invitationsLeft?: number;
  /** Active and comes with invitations (there may be none left). */
  canInvite?: boolean;
  openGymInvitations?: OpenGymInvitation[];
};

export type Booking = {
  id: string;
  scid: string;
  className: string;
  bookingTime: Date;
  classTime: Date;
}

export type OwedPtSessionItem = {
  _id: string;
  phoneNumber: string;
  uid?: string;
  clientName?: string;
  coachId?: string;
  coachName?: string;
  locationId?: string;
  dailyAttendanceId?: string;
  attendanceRowId?: string;
  attendanceDate: string;
  amount: number;
  status: "PENDING" | "DEDUCTED" | "PAID" | "WAIVED" | "FOC";
  note?: string;
};

/** Sales account credited with selling packages to this member. */
export type MemberSoldBy = {
  _id: string;
  name: string;
  role?: string;
};

export type Member = {
  id: string;
  name: string;
  phone: string;
  email: string;
  activePkgs: number;
  packages: MemberPackage[];
  bookings: Booking[];
  ptAttendance: any[];
  deductions?: AdjustmentRecord[];
  nationalId?: string;
  owedPtSessions?: OwedPtSessionItem[];
  soldBy?: MemberSoldBy | null;
  salesRep?: MemberSoldBy | null;
};

function soonestActiveExpiry(packages: MemberPackage[]): Date | null {
  const now = new Date().getTime();
  const times = (packages ?? [])
    .filter((pkg) => pkg.status?.toUpperCase() === "ACTIVE" && pkg.pkgEndDate)
    .map((pkg) => new Date(pkg.pkgEndDate).getTime())
    .filter((time) => !Number.isNaN(time) && time >= now);
  if (times.length === 0) return null;
  return new Date(Math.min(...times));
}

function MemberActionCell({ member }: { member: Member }) {
  const [showEditDialog, setShowEditDialog] = useState(false);

  return (
    <div
      className="flex items-center justify-end gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      <MemberNotesButton uid={member.id} memberName={member.name} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0 touch-manipulation">
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="truncate">Helping {member.name}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => navigator.clipboard.writeText(member.phone)}
          >
            Copy phone number
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`/dashboard/our-members/${member.id}`} className="w-full cursor-pointer">
              View member data
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setShowEditDialog(true)}
            className="cursor-pointer"
          >
            Edit member
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditMemberDialog
        member={member}
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
      />
    </div>
  );
}

export const columns = (pkgId?: string): ColumnDef<Member>[] => [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => {
      const name = row.getValue("name") as string;
      return (
        <div className="font-medium truncate max-w-[150px] sm:max-w-none">
          {name}
        </div>
      );
    },
  },
  {
    accessorKey: "phone",
    header: "Phone",
    cell: ({ row }) => {
      const phone = row.getValue("phone") as string;
      const nationalId = row.original.nationalId;
      return (
        <div className="flex flex-col">
          <span className="font-mono text-sm truncate max-w-[120px] sm:max-w-none">
            {phone}
          </span>
          {nationalId ? (
            <span
              className="font-mono text-[11px] text-muted-foreground truncate"
              title={`National ID: ${nationalId}`}
            >
              ID: {nationalId}
            </span>
          ) : null}
        </div>
      );
    },
  },
  {
    accessorKey: "email",
    header: "Email",
    cell: ({ row }) => {
      const email = row.getValue("email") as string;
      return (
        <div className="text-sm truncate max-w-[150px] sm:max-w-none text-muted-foreground">
          {email || "—"}
        </div>
      );
    },
  },
  {
    accessorKey: "activePkgs",
    header: "Status",
    cell: ({ row }) => {
      const activePkgs = row.getValue("activePkgs") as number;
      const expiry = soonestActiveExpiry(row.original.packages);

      if (pkgId) {
        const matchingPkg = row.original.packages.find(
          (p) => p._id === pkgId && p.status?.toUpperCase() === "ACTIVE"
        );
        if (matchingPkg) {
          const sessionsLeft = matchingPkg.remainingClasses === 1000 ? "Unlimited" : matchingPkg.remainingClasses;
          return (
            <div className="flex flex-col gap-0.5">
              <span className="inline-flex w-fit items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-green-900/30 dark:text-green-400">
                Active
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                {sessionsLeft} sessions left
              </span>
              <span className="text-[10px] text-muted-foreground/80">
                Expires {format(new Date(matchingPkg.pkgEndDate), "dd MMM yyyy")}
              </span>
            </div>
          );
        }
      }

      return (
        <div className="flex flex-col gap-0.5">
          <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            {activePkgs} active
          </span>
          <span className="text-xs text-muted-foreground">
            {expiry ? `Expires ${format(expiry, "dd MMM yyyy")}` : "No active expiry"}
          </span>
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => <MemberActionCell member={row.original} />,
  },
];
