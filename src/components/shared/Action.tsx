import React from "react";
import { Pressable, View } from "react-native";

import Spinner from "./Spinner";
import Text from "./Text";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Action({
  busy = false,
  dimmed,
  disabled,
  icon: Icon,
  label,
  onPress,
  onPressIn,
  primary,
}: {
  busy?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  icon: ReturnType<typeof icon>;
  label: string;
  onPress: () => void;
  onPressIn?: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className={cn("flex-1 items-center gap-2 active:opacity-70 disabled:opacity-50", dimmed && "opacity-50")}
      aria-busy={busy}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
    >
      <View
        className={cn(
          "h-14 items-center justify-center self-stretch rounded-2xl",
          primary ? "bg-accent" : "bg-accent-soft",
        )}
      >
        {busy ? (
          <Spinner size="sm" className={primary ? "text-accent-foreground" : "text-accent-soft-foreground"} />
        ) : (
          <Icon size={24} className={primary ? "text-accent-foreground" : "text-accent-soft-foreground"} />
        )}
      </View>
      <Text footnote numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}
