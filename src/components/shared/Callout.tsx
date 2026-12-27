import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";

export default function Callout({
  className,
  children,
  icon,
}: {
  children: React.ReactNode;
  className?: string;
  icon: React.ReactElement;
}) {
  return (
    <View className={cn("flex-row items-start gap-4 rounded-2xl px-4 py-3", className)}>
      <View>{icon}</View>
      <View className="flex-row flex-1">{children}</View>
    </View>
  );
}
