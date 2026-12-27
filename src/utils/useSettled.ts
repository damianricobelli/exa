import { useEffect, useState } from "react";

export default function useSettled<T>(value: T, delay = 400) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, value]);
  return settled;
}
