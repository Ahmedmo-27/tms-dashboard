import { financeApi, type FinanceParams } from "@/lib/data/finance";
import { getPackages } from "@/lib/data/package";
import type { ClassExportPackage } from "./class-export";
import type { CoachCreditedPurchase } from "./coach-export";

/** The package price list, or undefined when it can't be read. */
export async function loadPackagePrices(locationId: string | undefined): Promise<ClassExportPackage[] | undefined> {
  try {
    const list = await getPackages(locationId);
    return list.map((p) => {
      const price = Number(p.price);
      const sessions = Number(p.numberOfSessions);
      return {
        name: p.name,
        branch: p.branchLabel ?? "All branches",
        category: p.category,
        sessions: Number.isFinite(sessions) && sessions > 0 ? sessions : null,
        expiry: p.expiryPeriod ? `${p.expiryPeriod} days` : "",
        price: Number.isFinite(price) ? price : null,
        hidden: Boolean(p.hidden),
      };
    });
  } catch {
    return undefined;
  }
}

/** Runs `load` over `items`, 4 at a time, reporting progress; failed items are returned in `failed`. */
export async function loadEach<T, R>(
  items: T[],
  load: (item: T) => Promise<R>,
  onProgress: (done: number, total: number) => void,
): Promise<{ results: R[]; failed: T[] }> {
  const results: R[] = [];
  const failed: T[] = [];
  let next = 0;
  onProgress(0, items.length);
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      try {
        results.push(await load(item));
      } catch {
        failed.push(item);
      }
      onProgress(results.length + failed.length, items.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
  return { results, failed };
}

/** Packages bought that each of the coach's classes credits to this coach. */
export async function loadCoachPurchases(
  coachName: string,
  classTitles: string[],
  range: FinanceParams,
  onProgress: (done: number, total: number) => void,
): Promise<{ purchases: CoachCreditedPurchase[]; missingClasses: string[] }> {
  const { results, failed } = await loadEach(
    classTitles,
    async (classTitle) => {
      const d = await financeApi.classDetail({ ...range, classTitle });
      return d.purchases.filter((p) => p.coaches.includes(coachName)).map((p) => ({ ...p, classTitle }));
    },
    onProgress,
  );
  return { purchases: results.flat(), missingClasses: failed.sort() };
}
