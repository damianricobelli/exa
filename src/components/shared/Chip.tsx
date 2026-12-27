import React from "react";
import { Pressable } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";

export default function Chip({
  disabled,
  fill = false,
  icon,
  label,
  role = "button",
  selected = false,
  onPress,
}: {
  disabled?: boolean;
  fill?: boolean;
  icon?: React.ReactNode;
  label: string;
  onPress?: () => void;
  role?: "button" | "tab";
  selected?: boolean;
}) {
  return (
    <Pressable
      className={cn(
        "min-h-11 min-w-11.5 flex-row items-center justify-center gap-2 rounded-full transition-transform",
        fill ? "flex-1" : "px-4",
        selected ? "bg-foreground" : "bg-surface",
        disabled && "opacity-50",
        onPress && "active:scale-[0.97]",
      )}
      role={onPress ? role : undefined}
      aria-selected={role === "tab" ? selected : undefined}
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
    >
      {icon}
      <Text subHeadline numberOfLines={1} className={selected ? "text-background" : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}
