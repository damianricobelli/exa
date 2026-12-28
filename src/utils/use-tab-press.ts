import { useEffect, useEffectEvent } from "react";

import reportError from "./report-error";

type TabName = "activity" | "card" | "index" | "transfer";

const subscribers = new Map<TabName, Set<() => void>>();

export default function useTabPress(name: TabName, onPress: () => void) {
  const handle = useEffectEvent(onPress);
  useEffect(() => {
    const handler = () => handle();
    let handlers = subscribers.get(name);
    if (!handlers) {
      handlers = new Set();
      subscribers.set(name, handlers);
    }
    handlers.add(handler);
    return () => {
      subscribers.get(name)?.delete(handler);
    };
  }, [name]);
}

export function emitTabPress(name: TabName) {
  const handlers = subscribers.get(name);
  if (handlers) {
    for (const handler of handlers) {
      try {
        handler();
      } catch (error) {
        reportError(error);
      }
    }
  }
}
