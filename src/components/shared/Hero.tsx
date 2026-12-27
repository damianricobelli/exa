import React from "react";
import { View } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Hero({
  description,
  icon: Icon,
  title,
  tone = "neutral",
}: {
  description?: string;
  icon: ReturnType<typeof icon>;
  title: string;
  tone?: "danger" | "neutral" | "success";
}) {
  return (
    <View className="items-center gap-3 pt-3 pb-7">
      <View
        className={cn(
          "size-18 items-center justify-center rounded-full",
          tone === "success" ? "bg-accent" : "bg-surface",
        )}
      >
        <Icon
          size={32}
          className={
            tone === "success" ? "text-accent-foreground" : tone === "danger" ? "text-danger" : "text-foreground"
          }
        />
      </View>
      <Text headline emphasized role="heading" className="text-center">
        {title}
      </Text>
      {!!description && (
        <Text footnote className="text-center text-muted">
          {description}
        </Text>
      )}
    </View>
  );
}
