import { useSyncExternalStore } from "react";

import { onlineManager } from "@tanstack/react-query";

export default function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => onlineManager.isOnline(),
    () => true,
  );
}

function subscribe(listener: (online: boolean) => void) {
  return onlineManager.subscribe(listener);
}
