import { useEffect, useState } from "react";

import { quoteValidity } from "./lifi";

export default function useQuoteExpired(updatedAt: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!updatedAt) return;
    const expiry = updatedAt + quoteValidity;
    const timer = setTimeout(() => setNow(Math.max(Date.now(), expiry)), expiry - Date.now());
    return () => clearTimeout(timer);
  }, [updatedAt]);
  return now >= updatedAt + quoteValidity;
}
