import { useLayoutEffect, useSyncExternalStore } from "react";

import queryClient from "./query-client";
import useCover from "./use-cover";

import type { Query } from "@tanstack/react-query";

export default function useSheet(open: boolean, queued: boolean) {
  const waiting = useSyncExternalStore(
    subscribe,
    () => queued && !!queryClient.getQueryData<number>(["sheets"]),
    () => false,
  );
  const shown = open && !waiting;
  useCover(shown);
  useLayoutEffect(() => {
    if (!open || queued) return;
    queryClient.setQueryData<number>(["sheets"], (count = 0) => count + 1);
    return () => {
      queryClient.setQueryData<number>(["sheets"], (count = 0) => Math.max(count - 1, 0));
    };
  }, [open, queued]);
  return shown;
}

function subscribe(listener: () => void) {
  return queryClient.getQueryCache().subscribe(({ query }: { query: Query }) => {
    if (query.queryKey[0] === "sheets") listener();
  });
}
