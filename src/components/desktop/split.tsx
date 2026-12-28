import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";
import useDesktop from "../../utils/use-desktop";

export default function Split({
  aside,
  asideFirst = false,
  children,
  layout = "detail",
}: {
  aside?: React.ReactNode;
  asideFirst?: boolean;
  children: React.ReactNode;
  layout?: "detail" | "flow" | "half";
}) {
  const split = useDesktop("split");
  const side = !!aside && (
    <View
      className={cn(
        split && layout !== "half" && "-ml-1 web:wide:ml-0",
        split && layout === "detail" && "w-98 web:wide:w-103",
        split && layout === "flow" && "w-103 web:wide:w-108",
        split && layout === "half" && "flex-1 min-w-0",
      )}
    >
      {aside}
    </View>
  );
  return (
    <View className={cn(split ? "flex-row items-start web:wide:gap-4" : "gap-9")}>
      {asideFirst && !split && side}
      <View className={cn(split && "min-w-0 flex-1")}>{children}</View>
      {(!asideFirst || split) && side}
    </View>
  );
}

export function Sticky({ children }: { children: React.ReactNode }) {
  return <View className="px-5 web:split:sticky web:split:top-6">{children}</View>;
}
