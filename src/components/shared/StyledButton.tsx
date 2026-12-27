import React from "react";
import type { PressableProps } from "react-native";

import { Button as HeroButton } from "heroui-native/button";

import Spinner from "./Spinner";
import cn from "../../utils/cn";

import type { Variant } from "./buttonStyles";
import { base, labels } from "./buttonStyles";

export default function Button({
  children,
  className,
  disabled = false,
  loading = false,
  variant = "primary",
  ...properties
}: Omit<PressableProps, "children" | "disabled" | "style"> & {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean | null;
  loading?: boolean;
  variant?: Variant;
}) {
  return (
    <HeroButton
      variant={variant}
      isDisabled={!!disabled || loading}
      aria-busy={loading}
      className={cn(base, loading && "opacity-100", className)}
      {...properties}
    >
      {loading && <Spinner className={labels[variant]} />}
      {children}
    </HeroButton>
  );
}

Button.Label = HeroButton.Label;
