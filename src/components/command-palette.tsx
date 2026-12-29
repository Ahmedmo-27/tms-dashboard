"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lazyDialog } from "@/components/lazy-dialog";

const loadPanel = () => import("./command-palette-panel").then((m) => m.CommandPalettePanel);
const CommandPalettePanel = lazyDialog(loadPanel);

/** The search button in the header. The search window loads the first time it is needed. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Start the download when someone reaches for the button.
  const warmUp = () => void loadPanel().catch(() => {});

  return (
    <>
      <Button
        type="button"
        variant="outline"
        data-walkthrough="command-palette-btn"
        className="h-8 w-8 shrink-0 justify-center gap-2 px-0 text-muted-foreground hover:text-foreground md:h-8 md:w-[140px] md:justify-start md:px-2.5 lg:h-9 lg:w-[200px] xl:w-[220px]"
        onClick={() => setOpen(true)}
        onPointerEnter={warmUp}
        onFocus={warmUp}
        aria-label="Search"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden flex-1 truncate text-left text-xs sm:text-sm md:inline">
          Search...
        </span>
        <kbd className="pointer-events-none hidden h-4.5 select-none items-center rounded border bg-muted px-1.5 font-mono text-[10px] font-medium lg:inline-flex">
          {isMac ? "⌘K" : "Ctrl+K"}
        </kbd>
      </Button>
      <CommandPalettePanel open={open} onOpenChange={setOpen} />
    </>
  );
}
