import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";

export default function StatusIndicator({ type = "online" }: { type?: "notification" | "online" }) {
  return (
    <View
      className={cn(
        "absolute -top-0.5 -right-0.5 z-1 size-3 rounded-full border-2",
        type === "online" ? "border-accent-soft bg-accent" : "border-info-soft bg-info",
      )}
    />
  );
}
