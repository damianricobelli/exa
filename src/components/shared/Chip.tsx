import React from "react";
import { Pressable } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";

export default function Chip({
  disabled,
  icon,
  label,
  selected = false,
  onPress,
}: {
  disabled?: boolean;
  icon?: React.ReactNode;
  label: string;
  onPress?: () => void;
  selected?: boolean;
}) {
  return (
    <Pressable
      className={cn(
        "min-h-11 flex-row items-center gap-1.5 rounded-full px-4",
        selected ? "bg-accent-soft" : "bg-surface",
        disabled && "opacity-50",
        onPress && "active:opacity-70",
      )}
      role={onPress ? "button" : undefined}
      aria-label={label}
      disabled={disabled}
      onPress={onPress}
    >
      {icon}
      <Text footnote numberOfLines={1} className={selected ? "text-accent-soft-foreground" : "text-foreground"}>
        {label}
      </Text>
    </Pressable>
  );
}
