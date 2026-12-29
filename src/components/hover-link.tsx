"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that fetches its page when someone points at, touches or focuses it.
 * next/link fetches every link on screen, so menus and long lists download pages
 * nobody opens, again on each visit. Use this for menus and rows of links.
 */
export default function HoverLink({
  onPointerEnter,
  onFocus,
  ...props
}: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={wanted ? undefined : false}
      onPointerEnter={(event) => {
        setWanted(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
    />
  );
}
