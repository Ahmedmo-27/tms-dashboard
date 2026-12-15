"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  invalidateLocationsCache,
  type CheckInMode,
  type Location,
} from "@/lib/data/locations";
import { createLocation, updateLocation } from "@/lib/data/location-admin";

export const CHECK_IN_MODE_LABELS: Record<CheckInMode, string> = {
  QR_SCAN: "QR scan",
  ACCESS_CARD: "Access card",
};

interface BranchFormDialogProps {
  /** The branch to edit; leave out to add a new branch. */
  location?: Location;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BranchFormDialog({
  location,
  open,
  onOpenChange,
}: BranchFormDialogProps) {
  const router = useRouter();
  const isEdit = Boolean(location);

  const [branchName, setBranchName] = useState("");
  const [address, setAddress] = useState("");
  const [locationUrl, setLocationUrl] = useState("");
  const [checkInMode, setCheckInMode] = useState<CheckInMode>("QR_SCAN");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBranchName(location?.branchName ?? "");
    setAddress(location?.location ?? "");
    setLocationUrl(location?.locationUrl ?? "");
    setCheckInMode(location?.checkInMode ?? "QR_SCAN");
  }, [open, location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) {
      toast.error("Branch name is required");
      return;
    }
    setSaving(true);
    const input = {
      branchName: branchName.trim(),
      location: address.trim(),
      locationUrl: locationUrl.trim(),
      checkInMode,
    };
    const result = location
      ? await updateLocation(location._id, input)
      : await createLocation(input);
    setSaving(false);

    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    invalidateLocationsCache();
    toast.success(isEdit ? "Branch updated" : "Branch added");
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit branch" : "Add branch"}</DialogTitle>
          <DialogDescription>
            The check-in mode decides how members check in at this branch.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="branch-name">Branch name</Label>
            <Input
              id="branch-name"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-address">Address</Label>
            <Input
              id="branch-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-url">Map link</Label>
            <Input
              id="branch-url"
              value={locationUrl}
              onChange={(e) => setLocationUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="branch-checkin-mode">Check-in mode</Label>
            <Select
              value={checkInMode}
              onValueChange={(v) => setCheckInMode(v as CheckInMode)}
            >
              <SelectTrigger id="branch-checkin-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="QR_SCAN">
                  {CHECK_IN_MODE_LABELS.QR_SCAN}
                </SelectItem>
                <SelectItem value="ACCESS_CARD">
                  {CHECK_IN_MODE_LABELS.ACCESS_CARD}
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {checkInMode === "ACCESS_CARD"
                ? "Members tap their RFID card at the gate or the front desk."
                : "Members scan posted QR codes with the mobile app."}
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Save" : "Add branch"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
