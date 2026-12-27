"use client";
import { clientPage } from "@/components/client-page";
import Loading from "../loading";
import NetworkErrorPage from "@/components/ui/error-pages/network-error-fullpage";
import UnauthorizedPage from "@/components/ui/error-pages/UnauthorizedPage";
import { NetworkError, NotFoundError, UnauthorizedError } from "@/core/api-error";
import { getLocations } from "@/lib/data/locations";
import { CardCheckInDesk } from "@/components/ui/check-in/card-check-in-desk";

async function loadPage() {
  try {
    const locations = await getLocations().catch((e) => {
      if (e instanceof NotFoundError) return [];
      throw e;
    });
    const cardBranches = locations.filter(
      (loc) => loc.checkInMode === "ACCESS_CARD",
    );
    return <CardCheckInDesk branches={cardBranches} />;
  } catch (error) {
    if (error instanceof NetworkError) {
      return (
        <NetworkErrorPage
          title="Check-in Unavailable"
          description="Unable to load branches due to network issues."
          showBackButton={false}
        />
      );
    } else if (error instanceof UnauthorizedError) {
      return <UnauthorizedPage />;
    }
    throw error;
  }
}

export default clientPage(loadPage, <Loading />);
