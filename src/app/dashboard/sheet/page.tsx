"use client";
import { clientPage } from "@/components/client-page";
import Loading from "./loading";
import { redirect } from "next/navigation";
import { DailySheetContainer } from "@/components/ui/daily-sheet/daily-sheet-container";
import { getSheetDay } from "@/lib/data/daily-sheet";
import { getLocations } from "@/lib/data/locations";
import NetworkErrorPage from "@/components/ui/error-pages/network-error-fullpage";
import { NetworkError, UnauthorizedError } from "@/core/api-error";
import UnauthorizedPage from "@/components/ui/error-pages/UnauthorizedPage";
import { formatInTimeZone } from "date-fns-tz";

function sheetDateParam(raw?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return raw.trim();
  const parsed = raw ? new Date(raw) : new Date();
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return formatInTimeZone(base, "Africa/Cairo", "yyyy-MM-dd");
}

async function loadPage({
  searchParams,
}: {
  searchParams: { date?: string; locationId?: string };
}) {
  const params = searchParams;
  const date = sheetDateParam(params.date);
  let locationId = params.locationId;

  if (!locationId) {
    const locations = await getLocations().catch(() => []);
    const cairo =
      locations.find((l) => /^cairo$/i.test(l.branchName.trim())) ||
      locations.find((l) => /cairo/i.test(l.branchName)) ||
      locations.find((l) => /cairo/i.test(l.location));
    if (cairo) {
      const query = new URLSearchParams();
      if (params.date) query.set("date", params.date);
      query.set("locationId", cairo._id);
      redirect(`/dashboard/sheet?${query.toString()}`);
    }
  }

  try {
    const day = await getSheetDay(date, locationId);
    return (
      <DailySheetContainer
        key={`${date}:${locationId ?? "all"}`}
        initialDay={day}
        initialDate={date}
        locationId={locationId}
      />
    );
  } catch (error) {
    if (error instanceof NetworkError) {
      return (
        <NetworkErrorPage
          title="Sheet Unavailable"
          description="Unable to load the daily sheet due to network issues."
          showBackButton={false}
        />
      );
    }
    if (error instanceof UnauthorizedError) {
      return <UnauthorizedPage />;
    }
    throw error;
  }
}

export default clientPage(loadPage, <Loading />);
