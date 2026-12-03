"use server";

import { revalidatePath } from "next/cache";
import { tms } from "../tms-api";
import { deleteScanRow } from "../data/scan-rows";
import { nonUserDataSchema } from "../schemas/newUserSchema";
import { parseStateError } from "../utils/state-errors";

function revalidateInvitationPages(uid: string) {
  revalidatePath("/dashboard/scans-monitor");
  revalidatePath(`/dashboard/our-members/${uid}`);
}

/** Takes one invitation off the member's package and checks the guest in. */
export async function inviteOpenGymGuestAction(input: {
  uid: string;
  memberPackageId: string;
  name: string;
  phoneNumber: string;
  locationId: string;
}) {
  try {
    const guest = nonUserDataSchema.parse({
      name: input.name,
      phoneNumber: input.phoneNumber,
    });
    const response = await tms.post("/admin/openGym/invitation", {
      uid: input.uid,
      memberPackageId: input.memberPackageId,
      locationId: input.locationId,
      ...guest,
    });
    revalidateInvitationPages(input.uid);
    return {
      success: true as const,
      errors: null,
      data: response.data.data as {
        invitationsLeft: number;
        invitationsTotal: number;
      },
    };
  } catch (error) {
    return { ...parseStateError(error), success: false as const };
  }
}

/** Deletes the guest's check-in, which gives the invitation back. */
export async function undoOpenGymInvitationAction(input: {
  uid: string;
  dayId: string;
  rowId: string;
}) {
  try {
    await deleteScanRow({
      source: "open-gym",
      parentId: input.dayId,
      rowId: input.rowId,
    });
    revalidateInvitationPages(input.uid);
    return { success: true as const, errors: null, data: null };
  } catch (error) {
    return { ...parseStateError(error), success: false as const };
  }
}
