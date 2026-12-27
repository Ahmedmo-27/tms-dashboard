import { revalidatePath } from "@/lib/page-refresh";
import { tms } from "@/lib/tms-api";
import { getApiErrorMessage } from "@/lib/utils/api-error-message";
import { invalidateLocationsCache, type CheckInMode, type Location } from "@/lib/data/locations";

export type LocationInput = {
  branchName: string;
  location: string;
  locationUrl: string;
  checkInMode: CheckInMode;
};

export type LocationActionResult =
  | { ok: true; data: Location }
  | { ok: false; message: string };

function revalidateBranchPages() {
  invalidateLocationsCache();
  revalidatePath("/dashboard/qr-codes");
  revalidatePath("/dashboard/check-in");
}

export async function createLocation(
  input: LocationInput,
): Promise<LocationActionResult> {
  try {
    const response = await tms.post("/admin/locations", input);
    revalidateBranchPages();
    return { ok: true, data: response.data.data as Location };
  } catch (error) {
    return { ok: false, message: getApiErrorMessage(error) };
  }
}

export async function updateLocation(
  id: string,
  input: LocationInput,
): Promise<LocationActionResult> {
  try {
    const response = await tms.patch(`/admin/locations/${id}`, input);
    revalidateBranchPages();
    return { ok: true, data: response.data.data as Location };
  } catch (error) {
    return { ok: false, message: getApiErrorMessage(error) };
  }
}
