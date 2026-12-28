import React from "react";
import { View } from "react-native";

import Text from "./text";
import cn from "../../utils/cn";

export default function TitleBar({
  children,
  scrolled,
  title,
}: {
  children?: React.ReactNode;
  scrolled: boolean;
  title: string;
}) {
  return (
    <View
      className="absolute inset-x-0 top-0 z-10 h-15 flex-row items-center gap-2 px-4 web:desktop:hidden"
      pointerEvents="box-none"
    >
      <View
        className={cn(
          "absolute inset-x-0 top-0 -bottom-5 bg-linear-to-b from-background from-55% to-background/0 transition-opacity duration-200",
          scrolled ? "opacity-100" : "opacity-0",
        )}
        pointerEvents="none"
      />
      <View className="min-w-11" />
      <Text
        aria-hidden
        subHeadline
        emphasized
        numberOfLines={1}
        className={cn("flex-1 text-center transition-opacity duration-200", scrolled ? "opacity-100" : "opacity-0")}
      >
        {title}
      </Text>
      <View className="min-w-11 flex-row justify-end gap-2">{children}</View>
    </View>
  );
}

export function LargeTitle({ children }: { children: string }) {
  return (
    <Text
      role="heading"
      emphasized
      className="px-5 pt-15 pb-4 text-large-title leading-[39px] tracking-[-0.5px] web:desktop:mb-5 web:desktop:pt-1.5 web:desktop:pb-1.5 web:desktop:text-title"
    >
      {children}
    </Text>
  );
}
