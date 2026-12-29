"use client";
import { clientPage } from "@/components/client-page";
import Loading from "./loading";
import React from "react";
import CatalogPage from "./catalogPage";
import { getClasses } from "@/lib/data/class";
import { getPackages } from "@/lib/data/package";
import { getCoaches } from "@/lib/data/coaches";
import { getLocations } from "@/lib/data/locations";
import { Class } from "@/components/ui/classes/columns";
import { Package } from "@/components/ui/packages/columns";
import { Coach } from "@/components/ui/coaches/columns";
import type { Location } from "@/lib/data/locations";
import { NetworkError, NotFoundError, UnauthorizedError } from "@/core/api-error";
import NetworkErrorPage from "@/components/ui/error-pages/network-error-fullpage";
import UnauthorizedPage from "@/components/ui/error-pages/UnauthorizedPage";
import {
  deriveUniqueCategories,
  CLASS_CATEGORIES,
  PACKAGE_CATEGORIES,
} from "@/lib/utils/catalog";

async function loadPage({
  searchParams,
}: {
  searchParams: { locationId?: string };
}) {
  const params = searchParams;
  const locationId = params.locationId;

  let classes: Class[] = [];
  let packages: Package[] = [];
  let coaches: Coach[] = [];
  let locations: Location[] = [];

  try {
    [classes, packages, coaches, locations] = await Promise.all([
      getClasses(locationId, true).catch((e) => {
        if (e instanceof NotFoundError) return [];
        throw e;
      }),
      getPackages(locationId, true).catch((e) => {
        if (e instanceof NotFoundError) return [];
        throw e;
      }),
      getCoaches(true).catch((e) => {
        if (e instanceof NotFoundError) return [];
        throw e;
      }),
      getLocations().catch((e) => {
        if (e instanceof NotFoundError) return [];
        throw e;
      }),
    ]);
  } catch (error) {
    if (error instanceof NetworkError) {
      return (
        <NetworkErrorPage
          title="Catalog Data Unavailable"
          description="Unable to load catalog information due to network issues."
          showBackButton={false}
        />
      );
    }
    if (error instanceof UnauthorizedError) {
      return <UnauthorizedPage />;
    }
  }

  const classCategories = deriveUniqueCategories(classes, CLASS_CATEGORIES);
  const packageCategories = deriveUniqueCategories(packages, PACKAGE_CATEGORIES);

  return (
    <CatalogPage
      classes={classes}
      packages={packages}
      coaches={coaches}
      locations={locations}
      classCategories={classCategories}
      packageCategories={packageCategories}
    />
  );
}

export default clientPage(loadPage, <Loading />);
