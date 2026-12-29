import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportSkeleton } from "@/components/ui/loading/content-skeletons";
import { CoachPtAchievementReport } from "@/components/coach/reports/CoachPtAchievementReport";

export const metadata: Metadata = { title: "PT Achievement Report" };

export default function Page() {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <CoachPtAchievementReport />
    </Suspense>
  );
}
