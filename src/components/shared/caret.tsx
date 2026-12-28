import React, { useEffect } from "react";
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import AnimatedView from "./animated-view";

export default function Caret({ height }: { height: number }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    const step = { duration: 1, easing: Easing.linear };
    opacity.value = withRepeat(
      withSequence(withDelay(550, withTiming(0, step)), withDelay(550, withTiming(1, step))),
      -1,
    );
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const style = useAnimatedStyle(/* istanbul ignore next */ () => ({ opacity: opacity.value }));
  return <AnimatedView className="ml-[3px] w-[3px] rounded-xs bg-accent" style={[{ height }, style]} />;
}
