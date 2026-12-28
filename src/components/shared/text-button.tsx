import React, { type ComponentProps } from "react";
import { Pressable, type PressableProps } from "react-native";

import Text from "./text";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function TextButton({
  "aria-label": label,
  align = "center",
  className,
  disabled,
  hitSlop = 12,
  icon: Icon,
  onPress,
  ...properties
}: Omit<ComponentProps<typeof Text>, "onPress"> &
  Pick<PressableProps, "disabled" | "hitSlop" | "onPress"> & {
    align?: "center" | "start";
    icon?: ReturnType<typeof icon>;
  }) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className={cn(
        "flex-row items-center gap-1.5 active:opacity-70 disabled:opacity-50",
        align === "start" ? "self-start" : "self-center",
      )}
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
    >
      {Icon && <Icon size={18} className="text-link" />}
      <Text emphasized className={cn("text-link", className)} {...properties} />
    </Pressable>
  );
}
