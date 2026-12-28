import React from "react";
import { Pressable, View, type PressableProps } from "react-native";

import Spinner from "./spinner";
import Text from "./text";
import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";

import type icon from "./icon";

export default function Action({
  busy = false,
  dimmed,
  icon: Icon,
  label,
  neutral = false,
  fill = false,
  inline = false,
  primary,
  ...properties
}: Omit<PressableProps, "children" | "style"> & {
  busy?: boolean;
  dimmed?: boolean;
  fill?: boolean;
  icon: ReturnType<typeof icon>;
  inline?: boolean;
  label: string;
  neutral?: boolean;
  primary?: boolean;
}) {
  const color = primary ? "text-accent-foreground" : neutral ? "text-foreground" : "text-accent-soft-foreground";
  if (useDesktop()) {
    return (
      <Pressable
        role="button"
        aria-label={label}
        aria-busy={busy}
        className={cn(
          "items-center justify-center rounded-control transition-[scale,background-color] duration-150 active:scale-[0.97]",
          fill && "flex-1",
          inline || fill ? "min-h-11.5 min-w-31 flex-row gap-2 px-4.5" : "min-h-18.5 flex-1 gap-1.5 px-1",
          primary
            ? "bg-accent web:hover:bg-accent-hover"
            : neutral
              ? "bg-surface web:hover:bg-surface-secondary"
              : "bg-accent-soft web:hover:bg-accent-soft-hover",
          properties.disabled && "bg-surface",
          dimmed && "opacity-50",
        )}
        {...properties}
      >
        {busy ? (
          <Spinner size="sm" className={color} />
        ) : (
          <Icon size={20} className={properties.disabled ? "text-subtle" : color} />
        )}
        <Text
          emphasized={inline || fill}
          numberOfLines={1}
          className={cn(inline || fill ? "text-[1rem]" : "text-footnote", properties.disabled ? "text-subtle" : color)}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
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
        className="-mx-1.5 self-stretch text-center web:max-w-none! web:max-[350px]:text-[0.7rem]"
      >
        {label}
      </Text>
    </Pressable>
  );
}
