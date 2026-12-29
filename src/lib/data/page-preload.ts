import { formatInTimeZone } from "date-fns-tz";
import { getClasses } from "./class";
import { getCoaches } from "./coaches";
import { getLocations } from "./locations";
import { getMembers } from "./member";
import { getPackages } from "./package";
import { holdPreload, MEMBERS_FIRST_PAGE, MEMBERS_PAGE_SIZE, schedulePreloadKey } from "./preload-store";
import { getScheduledClasses } from "./schedule";

const warmLists = (...lists: (() => Promise<unknown>)[]) =>
  lists.forEach((load) => void load().catch(() => {}));

/** Starts loading the busiest pages when someone is about to open them. */
export function preloadPage(path: string): void {
  if (path === "/dashboard/schedule") {
    const today = formatInTimeZone(new Date(), "Africa/Cairo", "yyyy-MM-dd");
    holdPreload(schedulePreloadKey(today), () => getScheduledClasses(undefined, today));
    warmLists(getClasses, getCoaches, getLocations, getPackages);
  } else if (path === "/dashboard/our-members") {
    holdPreload(MEMBERS_FIRST_PAGE, () =>
      getMembers(null, 1, MEMBERS_PAGE_SIZE, undefined, undefined, "list")
    );
  } else if (path === "/dashboard/scans-monitor") {
    // The scans themselves are always loaded fresh.
    warmLists(getPackages, getClasses);
  }
}
