import { Package } from "@/components/ui/packages/columns";
import { tms } from "@/lib/tms-api";
import { getPackageBranchLabel } from "@/lib/utils/location-label";

export interface UpdatePackagePayload {
  _id: string;
  name?: string;
  numberOfSessions?: string;
  expiryPeriod?: string;
  price?: string;
  category?: string;
  notes?: string;
  openGymInvitations?: string;
  coachId?: string | null;
  hidden?: boolean;
  opensClasses?: string[];
  classRestrictions?: { cid: string; limit: number }[];
}

export const getPackages = async (locationId?: string): Promise<Package[]> => {
  try {
    const params = locationId ? { locationId } : undefined;
    const response = await tms.get("/admin/packages", { params });
    const packages = response.data.data as Package[];
    return packages.map((pkg) => ({
      ...pkg,
      branchLabel: getPackageBranchLabel(pkg.locationId) ?? undefined,
    }));
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const addPackage = async (pkg: Package, locationId?: string) => {
  try {
    const coachId =
      typeof pkg.coachId === "object" && pkg.coachId !== null
        ? pkg.coachId._id
        : pkg.coachId;

    const requestBody = {
      name: pkg.name,
      numberOfSessions: pkg.numberOfSessions,
      category: pkg.category,
      price: pkg.price,
      expiryPeriod: pkg.expiryPeriod,
      ...(pkg.notes !== undefined ? { notes: pkg.notes } : {}),
      ...(pkg.openGymInvitations !== undefined
        ? { openGymInvitations: pkg.openGymInvitations }
        : {}),
      ...(coachId ? { coachId } : {}),
      opensClasses: pkg.opensClasses,
      classRestrictions: pkg.classRestrictions,
      ...(locationId ? { locationId } : {}),
    };
    const response = await tms.post("admin/packages", requestBody);
    return response.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const changePackageVisibility = async (
  pkgId: string,
  hidden: boolean
) => {
  try {
    const response = await tms.patch(`admin/packages/${pkgId}`, {
      hidden,
    });
    return response.data;
  } catch (e) {
    console.log(e);
    throw e;
  }
};

export const editPackage = async (pkg: UpdatePackagePayload) => {
  try {
    const { _id, ...updateFields } = pkg;

    const response = await tms.patch(
      `admin/packages/${_id}`,
      updateFields
    );

    return response.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export async function deletePackage(packageId: string) {
  try {
    const response = await tms.delete(`admin/packages/${packageId}`);
    return response.data;
  } catch (error) {
    console.error("Error deleting package:", error);
    throw error;
  }
}
