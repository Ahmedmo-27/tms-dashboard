import { tms } from "@/lib/tms-api";
import type {
  GetSoldPackagesParams,
  SalesAccount,
  SoldPackage,
  SoldPackageSeller,
  SoldPackagesResponse,
} from "@/types/sales";

/** Sales accounts a sold package can be credited to. */
export const getSalesAccounts = async (): Promise<SalesAccount[]> => {
  const response = await tms.get("/sales/accounts");
  return response.data.data?.accounts ?? [];
};

export const getSoldPackages = async (
  params: GetSoldPackagesParams = {}
): Promise<SoldPackagesResponse> => {
  const queryParams: Record<string, string | number> = {
    page: params.page || 1,
    limit: params.limit || 25,
  };

  if (params.search?.trim()) queryParams.search = params.search.trim();
  if (params.seller && params.seller !== "all") queryParams.seller = params.seller;
  if (params.startDate) queryParams.startDate = params.startDate;
  if (params.endDate) queryParams.endDate = params.endDate;
  if (params.locationId && params.locationId !== "all") {
    queryParams.locationId = params.locationId;
  }

  const response = await tms.get("/sales/packages", { params: queryParams });
  return response.data.data;
};

/** Links a sales rep to a member (and marks their packages as sold by that rep); `null` clears it. */
export const assignMemberSalesRep = async (
  uid: string,
  soldBy: string | null
): Promise<{
  uid: string;
  salesRep: SoldPackageSeller | null;
  salesRepAssignedAt?: string | null;
}> => {
  const response = await tms.patch(`/sales/members/${uid}/seller`, { soldBy });
  return response.data.data;
};

/** Credits a sold package's member to a sales account; `null` clears the attribution. */
export const assignSoldPackageSeller = async (
  memberPackageId: string,
  soldBy: string | null
): Promise<Pick<SoldPackage, "memberPackageId" | "uid" | "soldBy">> => {
  const response = await tms.patch(
    `/sales/packages/${memberPackageId}/seller`,
    { soldBy }
  );
  return response.data.data;
};

export const downloadSalesmanPaymentsExcel = async (
  startDate: string,
  endDate: string
): Promise<void> => {
  const response = await tms.get("/sales/export-payments", {
    params: { startDate, endDate },
    responseType: "blob",
  });

  const blob = new Blob([response.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `salesman-payments-${startDate}-to-${endDate}.xlsx`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
