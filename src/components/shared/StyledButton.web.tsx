import React, { type ComponentProps } from "react";
import type { GestureResponderEvent } from "react-native";

import { Button as HeroButton } from "@heroui/react/button";

import { base, fills, labels, label as labelStyle } from "./buttonStyles";
import Spinner from "./Spinner";
import cn from "../../utils/cn";

import type NativeButton from "./StyledButton";

export default function Button({
  children,
  className,
  disabled = false,
  loading = false,
  variant = "primary",
  hitSlop: _hitSlop,
  onPress,
  onPressIn,
  onPressOut,
  "aria-label": label,
  "aria-hidden": hidden,
}: ComponentProps<typeof NativeButton>) {
  return (
    <HeroButton
      variant={variant === "ink" ? "primary" : variant}
      isDisabled={!!disabled && !loading}
      isPending={loading}
      onPress={press(onPress)}
      onPressStart={press(onPressIn)}
      onPressEnd={press(onPressOut)}
      aria-label={label}
      className={cn(
        base,
        "w-auto [&_svg]:m-0! [&_svg:not([data-slot=spinner-icon])]:size-5! tracking-normal transition-transform active:scale-[0.97]",
        labelStyle,
        labels[variant],
        fills[variant],
        loading && "opacity-100!",
        !!disabled && !loading && variant !== "ghost" && "bg-surface text-subtle opacity-100",
        hidden && "pointer-events-none",
        className,
      )}
    >
      {loading && <Spinner className={cn("size-5", labels[variant])} />}
      {children}
    </HeroButton>
  );
}

function Label({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn("truncate", className)}>{children}</span>;
}

Button.Label = Label;

function press(handler?: ((event: GestureResponderEvent) => void) | null) {
  return handler ? (event: unknown) => handler(event as GestureResponderEvent) : undefined;
}
