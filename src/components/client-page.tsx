"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { onPageRefresh } from "@/lib/page-refresh";

interface LoadProps {
  /** Last part of the address, for `[id]` pages. */
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  searchParams: any;
}

type View = { query: string; node?: ReactNode; error?: unknown };

/**
 * A page that loads its data in the browser instead of on the server, so the
 * server only sends a prerendered shell. Cloudflare's free plan allows 10 ms of
 * CPU per request, which server-rendering these pages does not fit in.
 */
export function clientPage(load: (props: LoadProps) => Promise<ReactNode>, loading: ReactNode) {
  function Content({ pathname }: { pathname: string }) {
    const query = useSearchParams().toString();
    const [view, setView] = useState<View | null>(null);
    const latestRun = useRef(0);

    const run = useCallback(async () => {
      const current = ++latestRun.current;
      const next: View = { query };
      try {
        next.node = await load({
          id: decodeURIComponent(pathname.split("/").pop() ?? ""),
          searchParams: Object.fromEntries(new URLSearchParams(query)),
        });
      } catch (error) {
        next.error = error;
      }
      // A newer load (other filter, or a refresh) has replaced this one.
      if (current === latestRun.current) setView(next);
    }, [pathname, query]);

    useEffect(() => {
      const runs = latestRun;
      void run();
      const stop = onPageRefresh(run);
      return () => {
        runs.current++;
        stop();
      };
    }, [run]);

    if (!view) return loading;
    // Thrown while rendering so redirect() and the error boundary both work.
    if (view.error) throw view.error;
    const stale = view.query !== query;
    return (
      <div aria-busy={stale} className={`min-h-full transition-opacity ${stale ? "opacity-60" : ""}`}>
        {view.node}
      </div>
    );
  }

  return function ClientPage() {
    const pathname = usePathname();
    return (
      <Suspense fallback={loading}>
        <Content key={pathname} pathname={pathname} />
      </Suspense>
    );
  };
}
