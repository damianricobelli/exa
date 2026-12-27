import React, { type ComponentProps } from "react";
import type { GestureResponderEvent } from "react-native";

import { Button as HeroButton } from "@heroui/react/button";

import { base, labels } from "./buttonStyles";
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
      variant={variant}
      isDisabled={!!disabled && !loading}
      isPending={loading}
      onPress={press(onPress)}
      onPressStart={press(onPressIn)}
      onPressEnd={press(onPressOut)}
      aria-label={label}
      className={cn(
        base,
        "w-auto text-subheadline font-semibold tracking-normal",
        labels[variant],
        hidden && "pointer-events-none",
        className,
      )}
    >
      {loading && <Spinner className={labels[variant]} />}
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
