import React from "react";
import { View } from "react-native";

import Text from "./text";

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
    <View className="flex-1 items-center justify-center gap-2 px-8 py-10 web:desktop:py-16" role="status">
      <View className="size-14 items-center justify-center rounded-full bg-surface">
        <Icon size={24} className="text-muted" />
      </View>
      <Text headline emphasized className="mt-1 text-center web:text-balance">
        {title}
      </Text>
      {!!description && (
        <Text footnote className="max-w-70 text-center text-muted web:text-balance">
          {description}
        </Text>
      )}
      <View className="mt-4 items-center empty:hidden">{children}</View>
    </View>
  );
}
