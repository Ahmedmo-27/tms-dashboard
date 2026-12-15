"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OpenGymBranchSelect } from "@/components/ui/open-gym/branch-select";
import type { MemberPackage } from "@/components/ui/members/columns";
import { inviteOpenGymGuestAction } from "@/lib/actions/open-gym-invitation-actions";
import { useManagementBranchSelection } from "@/lib/hooks/use-management-branch-selection";

export function InviteGuestDialog({
  uid,
  memberName,
  packages,
  onClose,
}: {
  uid: string;
  memberName: string;
  /** Packages with at least one invitation left; never empty. */
  packages: MemberPackage[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { locationId, setModalLocationId, needsBranchSelection, hasLocationId } =
    useManagementBranchSelection();
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [memberPackageId, setMemberPackageId] = useState(
    packages[0]?.memberPackageId ?? ""
  );
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  const selected =
    packages.find((pkg) => pkg.memberPackageId === memberPackageId) ??
    packages[0];
  const left = selected?.invitationsLeft ?? 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrors({});
    const result = await inviteOpenGymGuestAction({
      uid,
      memberPackageId: selected?.memberPackageId ?? "",
      name,
      phoneNumber,
      locationId,
    }).catch(() => ({
      success: false as const,
      data: null,
      errors: {
        message:
          "Could not reach the server. Check the open gym list before trying again.",
      },
    }));
    setSaving(false);
    if (!result.success) {
      setErrors(result.errors ?? {});
      return;
    }
    toast.success(
      `${name.trim()} is checked in. ${result.data.invitationsLeft} of ${result.data.invitationsTotal} invitations left.`
    );
    router.refresh();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-[440px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite a guest to open gym</DialogTitle>
          <DialogDescription>
            Uses 1 of {memberName}&apos;s {left} remaining invitation
            {left === 1 ? "" : "s"} and checks the guest in now.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {packages.length > 1 && (
            <div className="space-y-2">
              <Label>Take it from</Label>
              <Select
                value={selected?.memberPackageId}
                onValueChange={setMemberPackageId}
                disabled={saving}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {packages.map((pkg) => (
                    <SelectItem
                      key={pkg.memberPackageId}
                      value={pkg.memberPackageId!}
                    >
                      {pkg.name} ({pkg.invitationsLeft} left, ends{" "}
                      {format(new Date(pkg.pkgEndDate), "dd MMM yyyy")})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {needsBranchSelection && (
            <OpenGymBranchSelect
              value={locationId}
              onChange={setModalLocationId}
              disabled={saving}
            />
          )}
          <div className="space-y-2">
            <Label htmlFor="invitee-name">Guest name</Label>
            <Input
              id="invitee-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              autoFocus
              disabled={saving}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="invitee-phone">Guest phone number</Label>
            <Input
              id="invitee-phone"
              type="tel"
              inputMode="numeric"
              placeholder="01xxxxxxxxx"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/\s/g, ""))}
              autoComplete="off"
              disabled={saving}
            />
            {errors.phoneNumber && (
              <p className="text-sm text-destructive">{errors.phoneNumber}</p>
            )}
          </div>
          {errors.message && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {errors.message}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                saving || !hasLocationId || !name.trim() || !phoneNumber.trim()
              }
            >
              {saving ? "Checking in..." : "Use invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
