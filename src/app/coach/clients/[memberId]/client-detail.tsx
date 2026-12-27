"use client";

import { usePathname } from "next/navigation";
import { PackageDetail } from "@/components/coach/PackageDetail";

export default function CoachClientDetailPage() {
  // Not useParams: every id is served by the same prerendered page.
  const memberId = decodeURIComponent(usePathname().split("/").pop() ?? "");
  return <PackageDetail memberId={memberId} />;
}
