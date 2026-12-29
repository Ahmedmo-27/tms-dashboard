"use client";
import { clientPage } from "@/components/client-page";
import Loading from "./loading";
import React from "react";
import { getClasses } from "@/lib/data/class";
import { SchedulePage } from "./schedulePage";
import { getScheduledClasses } from "@/lib/data/schedule";
import { schedulePreloadKey, takePreloaded } from "@/lib/data/preload-store";
import { Class } from "@/components/ui/classes/columns";
import { NetworkError, NotFoundError, UnauthorizedError } from "@/core/api-error";
import { getCoaches } from "@/lib/data/coaches";
import { getLocations } from "@/lib/data/locations";
import { getPackages } from "@/lib/data/package";
import { Package } from "@/components/ui/packages/columns";
import NetworkErrorPage from "@/components/ui/error-pages/network-error-fullpage";
import UnauthorizedPage from "@/components/ui/error-pages/UnauthorizedPage";
import { formatInTimeZone } from "date-fns-tz";

async function loadPage({
  searchParams,
}: {
  searchParams: { locationId?: string; date?: string };
}) {
  try {
    const params = searchParams;
    const locationId = params.locationId;
    const dateParam = params.date
      ? params.date
      : formatInTimeZone(new Date(), "Africa/Cairo", "yyyy-MM-dd");

    const [scheduledClasses, classes, coaches, locationDocs, catalogPackages] =
      await Promise.all([
        (locationId
          ? getScheduledClasses(locationId, dateParam)
          : takePreloaded(schedulePreloadKey(dateParam), () => getScheduledClasses(undefined, dateParam))
        ).catch((e) => {
          if (e instanceof NotFoundError) return [];
          throw e;
        }),
        getClasses().catch((e) => {
          if (e instanceof NotFoundError) return [] as Class[];
          throw e;
        }),
        getCoaches().catch((e) => {
          if (e instanceof NotFoundError) return [];
          throw e;
        }),
        getLocations().catch(() => []),
        getPackages().catch((e) => {
          if (e instanceof NotFoundError) return [] as Package[];
          throw e;
        }),
      ]);

    // ✅ Explicitly type Map<string, string>
    const classIdsMap: Map<string, string> = new Map(
      (classes as Class[]).map((cls) => [cls.title, cls._id])
    );

    const classDurationMap: Map<string, number> = new Map(
      (classes as Class[]).map((cls) => [
        cls._id,
        cls.defaultDuration ?? (/reformer/i.test(cls.title || "") ? 50 : 60),
      ])
    );

    return (
      <div className="flex flex-col gap-3">
        <SchedulePage
          key={`${dateParam}:${locationId ?? "all"}`}
          scheduledClasses={scheduledClasses}
          classIdsMap={classIdsMap}
          classDurationMap={classDurationMap}
          coaches={coaches}
          locations={locationDocs}
          initialLocationId={locationId}
          initialDate={dateParam}
          catalogPackages={catalogPackages}
        />
      </div>
    );
  } catch (error) {
    if (error instanceof NetworkError) {
      return (
        <NetworkErrorPage
          title="Schedule Unavailable"
          description="Unable to load schedule due to network issues."
          showBackButton={false}
        />
      );
    } else if (error instanceof UnauthorizedError) {
      return <UnauthorizedPage />;
    }

    throw error; // Let Next.js handle unexpected errors
  }
}

export default clientPage(loadPage, <Loading />);
