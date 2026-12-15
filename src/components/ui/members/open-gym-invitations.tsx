"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "react-hot-toast";
import { ChevronDown, ChevronUp, Ticket, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InviteGuestDialog } from "@/components/ui/dialogs/open-gym/invite-guest-dialog";
import type { Member } from "@/components/ui/members/columns";
import { undoOpenGymInvitationAction } from "@/lib/actions/open-gym-invitation-actions";
import {
  getInvitationPackages,
  getUsedInvitations,
} from "@/lib/utils/open-gym-invitations";

type UsedInvitation = ReturnType<typeof getUsedInvitations>[number];

/** Open gym invitations the member has left, with the action that uses one. */
export function OpenGymInvitations({
  member,
}: {
  member: Pick<Member, "id" | "name" | "packages">;
}) {
  const router = useRouter();
  const [inviting, setInviting] = useState(false);
  const [showUsed, setShowUsed] = useState(false);
  const [undoing, setUndoing] = useState<UsedInvitation | null>(null);
  const [saving, setSaving] = useState(false);

  const packages = getInvitationPackages(member.packages ?? []);
  const withBalance = packages.filter((pkg) => (pkg.invitationsLeft ?? 0) > 0);
  const used = getUsedInvitations(member.packages ?? []);
  if (packages.length === 0 && used.length === 0) return null;

  const left = packages.reduce((sum, pkg) => sum + (pkg.invitationsLeft ?? 0), 0);

  const handleUndo = async () => {
    if (!undoing || saving) return;
    setSaving(true);
    const result = await undoOpenGymInvitationAction({
      uid: member.id,
      dayId: undoing.dayId,
      rowId: undoing.rowId,
    }).catch(() => null);
    setSaving(false);
    if (!result?.success) {
      toast.error(
        result?.errors?.message ?? "Could not undo this invitation. Try again."
      );
      return;
    }
    toast.success("Invitation returned and check-in removed");
    setUndoing(null);
    router.refresh();
  };

  return (
    <section
      aria-label="Open gym invitations"
      className="mx-4 mt-4 rounded-lg border p-3.5 sm:mx-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-semibold">
              {packages.length === 0
                ? "No package with open gym invitations right now"
                : left === 0
                  ? "No open gym invitations left"
                  : `${left} open gym invitation${left === 1 ? "" : "s"} left`}
            </p>
            {packages.map((pkg) => (
              <p
                key={pkg.memberPackageId}
                className="text-xs text-muted-foreground"
              >
                {pkg.name}: {pkg.invitationsLeft} of {pkg.invitationsTotal} left,
                ends {format(new Date(pkg.pkgEndDate), "dd MMM yyyy")}
              </p>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {used.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 cursor-pointer gap-1.5"
              aria-expanded={showUsed}
              onClick={() => setShowUsed((prev) => !prev)}
            >
              {used.length} used
              {showUsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            className="h-9 cursor-pointer gap-1.5"
            disabled={withBalance.length === 0}
            onClick={() => setInviting(true)}
          >
            <UserPlus className="h-4 w-4" />
            Invite a guest
          </Button>
        </div>
      </div>

      {showUsed && used.length > 0 && (
        <ul className="mt-3 divide-y border-t">
          {used.map((invitation) => (
            <li
              key={invitation.rowId}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{invitation.guestName}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{invitation.guestPhone}</span> ·{" "}
                  {format(new Date(invitation.usedAt), "dd MMM yyyy, hh:mm a")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0 cursor-pointer"
                onClick={() => setUndoing(invitation)}
                aria-label={`Undo invitation for ${invitation.guestName}`}
              >
                Undo
              </Button>
            </li>
          ))}
        </ul>
      )}

      {inviting && withBalance.length > 0 && (
        <InviteGuestDialog
          uid={member.id}
          memberName={member.name}
          packages={withBalance}
          onClose={() => setInviting(false)}
        />
      )}

      <Dialog
        open={undoing !== null}
        onOpenChange={(open) => !open && !saving && setUndoing(null)}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Undo this invitation?</DialogTitle>
            <DialogDescription>
              {undoing?.guestName} is removed from the open gym check-ins and{" "}
              {member.name} gets the invitation back.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUndoing(null)}
              disabled={saving}
            >
              Keep it
            </Button>
            <Button variant="destructive" onClick={handleUndo} disabled={saving}>
              {saving ? "Undoing..." : "Undo invitation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
