"use client";
import { clientPage } from "@/components/client-page";
import Loading from "./loading";
import React from "react";
import PaymentsContainer from "@/components/ui/payments/payments-container";
import { PaymentsPinGate } from "@/components/ui/payments/payments-pin-gate";
import { getPayments } from "@/lib/data/payments";
import { CreditCard } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import NetworkErrorPage from "@/components/ui/error-pages/network-error-fullpage";
import { NetworkError, UnauthorizedError } from "@/core/api-error";
import UnauthorizedPage from "@/components/ui/error-pages/UnauthorizedPage";
import { formatInTimeZone } from "date-fns-tz";

// The API buckets payments by Africa/Cairo calendar day, so send it a plain
// Cairo yyyy-MM-dd rather than a locale-formatted timestamp.
function cairoDateParam(raw?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return raw.trim();
  const parsed = raw ? new Date(raw) : new Date();
  const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return formatInTimeZone(base, "Africa/Cairo", "yyyy-MM-dd");
}

async function loadPage({
  searchParams,
}: {
  searchParams: {
    date?: string;
    startDate?: string;
    endDate?: string;
    from?: string;
    to?: string;
    locationId?: string;
  };
}) {
  const params = searchParams;
  const rawStart = params.startDate || params.from;
  const rawEnd = params.endDate || params.to;

  let startDate: string;
  let endDate: string;

  if (rawStart || rawEnd) {
    const s = cairoDateParam(rawStart || rawEnd);
    const e = cairoDateParam(rawEnd || rawStart);
    if (s <= e) {
      startDate = s;
      endDate = e;
    } else {
      startDate = e;
      endDate = s;
    }
  } else if (params.date) {
    startDate = cairoDateParam(params.date);
    endDate = startDate;
  } else {
    const today = cairoDateParam();
    startDate = today;
    endDate = today;
  }

  const locationId = params.locationId;
  try {
    const payments = await getPayments(
      startDate === endDate ? startDate : undefined,
      locationId,
      startDate,
      endDate
    );
    return (
      <div className="flex min-h-full flex-col gap-4 p-4 sm:gap-6 sm:p-6 lg:gap-8 lg:p-8">
        {/* Header Section */}
        <div className="flex flex-col gap-3 sm:gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <CreditCard className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">Payments</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Track and manage all payment transactions
              </p>
            </div>
          </div>
        </div>

        <Separator />

        {/* Main Content */}
        <div className="flex-1" data-walkthrough="payments-container">
          <PaymentsPinGate>
            <PaymentsContainer
              payments={payments}
              initialDate={startDate === endDate ? startDate : undefined}
              initialStartDate={startDate}
              initialEndDate={endDate}
            />
          </PaymentsPinGate>
        </div>
      </div>
    );
  } catch (error) {
    if (error instanceof NetworkError) {
      return (
        <NetworkErrorPage
          title="Payments Data Unavailable"
          description="Unable to load payments information due to network issues."
          showBackButton={false}
        />
      );
    } else if (error instanceof UnauthorizedError) {
      return <UnauthorizedPage />;
    }
  }
}

export default clientPage(loadPage, <Loading />);
