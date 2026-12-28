import { useSyncExternalStore } from "react";

import type { Breakpoint } from "./use-desktop";

export default function useDesktop(breakpoint: Breakpoint = "desktop") {
  const query = queries[breakpoint];
  return useSyncExternalStore(
    query.subscribe,
    () => query.media?.matches ?? false,
    () => false,
  );
}

const queries = { desktop: watch(760), split: watch(1080), wide: watch(1240) };

function watch(width: number) {
  const media = typeof window === "undefined" ? undefined : window.matchMedia(`(width >= ${width}px)`);
  return {
    media,
    subscribe: (listener: () => void) => {
      media?.addEventListener("change", listener);
      return () => media?.removeEventListener("change", listener);
    },
  };
}
