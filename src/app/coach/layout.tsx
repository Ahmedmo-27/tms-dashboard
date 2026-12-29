"use client";

import type { ReactNode } from "react";
import RequireCoachAuth from "@/components/coach/RequireCoachAuth";
import { CoachDashboardShell } from "@/components/coach/CoachDashboardShell";

import { WalkthroughProvider } from "@/lib/tutorials/walkthrough-context";
import { TutorialLayer } from "@/components/tutorials/tutorial-layer";

export default function CoachLayout({ children }: { children: ReactNode }) {
  return (
    <RequireCoachAuth>
      <WalkthroughProvider>
        <CoachDashboardShell>{children}</CoachDashboardShell>
        <TutorialLayer />
      </WalkthroughProvider>
    </RequireCoachAuth>
  );
}

