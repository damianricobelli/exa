import React from "react";
import { Pressable, View, type PressableProps } from "react-native";

import Spinner from "./Spinner";
import Text from "./Text";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Action({
  busy = false,
  dimmed,
  icon: Icon,
  label,
  neutral = false,
  primary,
  ...properties
}: Omit<PressableProps, "children" | "style"> & {
  busy?: boolean;
  dimmed?: boolean;
  icon: ReturnType<typeof icon>;
  label: string;
  neutral?: boolean;
  primary?: boolean;
}) {
  const color = primary ? "text-accent-foreground" : neutral ? "text-foreground" : "text-accent-soft-foreground";
  return (
    <Pressable
      role="button"
      aria-label={label}
      className={cn(
        "flex-1 items-center gap-2 transition-transform active:scale-[0.97] disabled:opacity-40",
        dimmed && "opacity-50",
      )}
      aria-busy={busy}
      {...properties}
    >
      <View
        className={cn(
          "h-14 items-center justify-center self-stretch rounded-2xl",
          primary ? "bg-accent" : neutral ? "bg-surface" : "bg-accent-soft",
        )}
      >
        {busy ? <Spinner size="sm" className={color} /> : <Icon size={24} className={color} />}
      </View>
      <Text
        caption
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        maxFontSizeMultiplier={1.3}
        className="-mx-1.5 self-stretch text-center"
      >
        {label}
      </Text>
    </Pressable>
  );
}
