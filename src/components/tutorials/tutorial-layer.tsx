"use client";

import { lazyDialog } from "@/components/lazy-dialog";
import { useWalkthrough } from "@/lib/tutorials/walkthrough-context";

const HelpScenariosDialog = lazyDialog(() => import("./help-scenarios-dialog").then((m) => m.HelpScenariosDialog));
const WalkthroughOverlay = lazyDialog(() => import("./walkthrough-overlay").then((m) => m.WalkthroughOverlay));

/** Guides and their step-by-step overlay, downloaded only when someone opens them. */
export function TutorialLayer() {
  const { isActive, isHelpModalOpen, closeHelpModal } = useWalkthrough();
  return (
    <>
      <WalkthroughOverlay open={isActive} />
      <HelpScenariosDialog open={isHelpModalOpen} onOpenChange={(open) => !open && closeHelpModal()} />
    </>
  );
}
