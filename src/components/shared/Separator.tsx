import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";

export default function Separator({ className, vertical = false }: { className?: string; vertical?: boolean }) {
  return <View className={cn(vertical ? "w-px self-stretch" : "h-px self-stretch", "bg-border", className)} />;
}
