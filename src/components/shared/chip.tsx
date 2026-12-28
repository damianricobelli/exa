import React from "react";
import { Platform, Pressable } from "react-native";

import Text from "./text";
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
        "min-h-11 min-w-11.5 web:desktop:min-h-9.5 web:desktop:min-w-0 flex-row items-center justify-center gap-2 rounded-full transition-transform",
        fill ? "flex-1" : "px-4 web:desktop:px-3.5",
        selected ? "bg-foreground" : "bg-surface",
        disabled && "opacity-50",
        onPress && "active:scale-[0.97]",
      )}
      role={onPress ? role : undefined}
      aria-pressed={onPress && role === "button" ? selected : undefined}
      aria-selected={role === "tab" || Platform.OS !== "web" ? selected : undefined}
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
    >
      {icon}
      <Text subHeadline numberOfLines={1} className={cn("web:desktop:text-footnote", selected && "text-background")}>
        {label}
      </Text>
    </Pressable>
  );
}
