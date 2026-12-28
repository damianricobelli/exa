import React, { type ComponentProps } from "react";
import { TextInput } from "react-native";

import cn from "../../utils/cn";

import type NativeInput from "./input";

export default function Input({ className, isInvalid, ...properties }: ComponentProps<typeof NativeInput>) {
  return (
    <TextInput
      placeholderTextColor="var(--subtle)"
      aria-invalid={isInvalid}
      className={cn(
        "h-14 min-w-0 rounded-2xl bg-surface px-4 font-normal text-subheadline text-foreground outline-none desktop:h-11.5 desktop:text-[1rem] focus-visible:ring-2 focus-visible:ring-focus",
        className,
      )}
      {...properties}
    />
  );
}
