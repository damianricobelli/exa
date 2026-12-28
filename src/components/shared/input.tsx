import React, { type ComponentProps } from "react";

import { Input as HeroInput } from "heroui-native/input";

import cn from "../../utils/cn";

export default function Input({ className, ...properties }: ComponentProps<typeof HeroInput>) {
  return (
    <HeroInput
      className={cn(
        "h-14 rounded-2xl border-0 bg-surface px-4 text-[1.0625rem] font-normal text-foreground shadow-none android:[elevation:0]",
        className,
      )}
      placeholderColorClassName="text-subtle"
      {...properties}
    />
  );
}
