import React from "react";
import { View } from "react-native";

import Text from "./Text";

import type icon from "./icon";

export default function EmptyState({
  children,
  description,
  icon: Icon,
  title,
}: {
  children?: React.ReactNode;
  description?: string;
  icon: ReturnType<typeof icon>;
  title: string;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-3 px-8 py-10" role="status">
      <View className="size-14 items-center justify-center rounded-full bg-surface">
        <Icon size={24} className="text-muted" />
      </View>
      <Text headline emphasized className="text-center">
        {title}
      </Text>
      {!!description && (
        <Text footnote className="text-center text-muted">
          {description}
        </Text>
      )}
      {children}
    </View>
  );
}
