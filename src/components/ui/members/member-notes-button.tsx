"use client";

import { useRef } from "react";
import { StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MemberNotes } from "@/components/ui/members/member-notes";
import { canKeepMemberNotes } from "@/lib/config/roles";
import { useAppSelector } from "@/lib/hooks";

/** Opens the signed-in account's private notes about a member in a pop-up. */
export function MemberNotesButton({
  uid,
  memberName,
}: {
  uid: string;
  memberName: string;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const contentRef = useRef<HTMLDivElement>(null);
  if (!canKeepMemberNotes(user?.role as string | undefined)) return null;

  return (
    // React bubbles clicks out of the dialog's portal, so without this a click
    // inside the pop-up would also open the member row it belongs to.
    <div onClick={(event) => event.stopPropagation()}>
      <Dialog>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="cursor-pointer"
            aria-label={`Notes for ${memberName}`}
          >
            <StickyNote />
            Notes
          </Button>
        </DialogTrigger>
        <DialogContent
          ref={contentRef}
          onInteractOutside={(event) => {
            // A stray click outside must not throw away a half-written note.
            const drafts = contentRef.current?.querySelectorAll("textarea") ?? [];
            if ([...drafts].some((draft) => draft.value.trim())) {
              event.preventDefault();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle className="pr-6">{memberName}</DialogTitle>
            <DialogDescription className="sr-only">
              Your private notes about {memberName}
            </DialogDescription>
          </DialogHeader>
          <MemberNotes
            uid={uid}
            className="m-0 min-w-0 border-0 bg-transparent p-0 sm:mx-0"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
