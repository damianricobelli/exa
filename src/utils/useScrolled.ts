import { useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

export default function useScrolled(threshold = 24) {
  const [scrolled, setScrolled] = useState(false);
  function onScroll({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    setScrolled(nativeEvent.contentOffset.y > threshold);
  }
  return { onScroll, scrolled };
}
