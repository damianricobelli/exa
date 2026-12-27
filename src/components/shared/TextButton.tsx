import React, { type ComponentProps } from "react";
import { Pressable, type PressableProps } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";

export default function TextButton({
  "aria-label": label,
  className,
  disabled,
  hitSlop = 12,
  onPress,
  ...properties
}: Omit<ComponentProps<typeof Text>, "onPress"> & Pick<PressableProps, "disabled" | "hitSlop" | "onPress">) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className="self-center active:opacity-70 disabled:opacity-50"
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
    >
      <Text emphasized className={cn("text-link", className)} {...properties} />
    </Pressable>
  );
}
