import React, { createContext, use, type ComponentProps } from "react";
import type { PressableProps } from "react-native";

import { Button as HeroButton } from "heroui-native/button";

import { base, fills, label, labels } from "./button-styles";
import Spinner from "./spinner";
import cn from "../../utils/cn";

import type { Variant } from "./button-styles";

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
  const idle = !!disabled && !loading && variant !== "ghost";
  return (
    <HeroButton
      variant={variant === "ink" ? "primary" : variant}
      isDisabled={!!disabled || loading}
      aria-busy={loading}
      className={cn(base, fills[variant], loading && "opacity-100", idle && "bg-surface opacity-100", className)}
      {...properties}
    >
      {loading && <Spinner size="md" className={labels[variant]} />}
      <ToneContext value={idle ? "text-subtle" : labels[variant]}>{children}</ToneContext>
    </HeroButton>
  );
}

const ToneContext = createContext<"text-subtle" | (typeof labels)[Variant]>(labels.primary);

function Label({ className, ...properties }: ComponentProps<typeof HeroButton.Label>) {
  return <HeroButton.Label className={cn(label, use(ToneContext), className)} {...properties} />;
}

Button.Label = Label;
