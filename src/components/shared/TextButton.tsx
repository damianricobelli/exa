import React, { type ComponentProps } from "react";
import { Pressable, type PressableProps } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function TextButton({
  "aria-label": label,
  className,
  disabled,
  hitSlop = 12,
  icon: Icon,
  onPress,
  ...properties
}: Omit<ComponentProps<typeof Text>, "onPress"> &
  Pick<PressableProps, "disabled" | "hitSlop" | "onPress"> & { icon?: ReturnType<typeof icon> }) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className="flex-row items-center gap-1.5 self-center active:opacity-70 disabled:opacity-50"
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
    >
      {Icon && <Icon size={18} className="text-link" />}
      <Text emphasized className={cn("text-link", className)} {...properties} />
    </Pressable>
  );
}
