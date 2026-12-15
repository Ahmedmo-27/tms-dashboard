"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Location } from "@/lib/data/locations";
import {
  BranchFormDialog,
  CHECK_IN_MODE_LABELS,
} from "@/components/ui/qr-codes/branch-form-dialog";

/** Branch list with add/edit (management only: the API restricts these routes). */
export function BranchesSection({ locations }: { locations: Location[] }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Location | undefined>(undefined);

  const openAdd = () => {
    setEditing(undefined);
    setDialogOpen(true);
  };
  const openEdit = (loc: Location) => {
    setEditing(loc);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Branches</h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            QR-scan branches use the codes below. Access-card branches check
            members in by RFID card.
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add branch
        </Button>
      </div>
      {locations.length > 0 && (
        <div className="divide-y rounded-lg border">
          {locations.map((loc) => {
            const mode = loc.checkInMode ?? "QR_SCAN";
            return (
              <div
                key={loc._id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {loc.branchName}
                  </p>
                  {loc.location && (
                    <p className="truncate text-xs text-muted-foreground">
                      {loc.location}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={mode === "ACCESS_CARD" ? "default" : "secondary"}>
                    {CHECK_IN_MODE_LABELS[mode]}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1"
                    onClick={() => openEdit(loc)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <BranchFormDialog
        location={editing}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </div>
  );
}
