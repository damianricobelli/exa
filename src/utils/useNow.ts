import { useEffect, useState } from "react";
import { AppState } from "react-native";

export default function useNow(active: boolean, interval = 1000, until?: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      setNow(Date.now());
    };
    const first = setTimeout(tick);
    const timer = setInterval(tick, interval);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") tick();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      subscription.remove();
    };
  }, [active, interval, until]);
  return now;
}
