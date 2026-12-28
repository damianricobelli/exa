import React from "react";
import { View } from "react-native";

import PaneContext from "../context/pane-context";
import Text from "../shared/text";

import type icon from "../shared/icon";

export default function Lead({
  art,
  aside,
  children,
  description,
  title,
}: {
  art?: React.ReactNode;
  aside?: React.ReactNode;
  children?: React.ReactNode;
  description?: string;
  title: string;
}) {
  return (
    <View className="mx-5 rounded-panel bg-surface">
      <View className="pane-scope min-h-75 flex-row items-center gap-10 p-8 web:wide:gap-16 web:wide:p-12">
        <PaneContext value="inner">
          <View className="min-w-0 flex-1 items-start gap-3">
            {art}
            <Text title2 emphasized role="heading" aria-level={2} className="max-w-105 web:text-balance">
              {title}
            </Text>
            {!!description && (
              <Text callout className="max-w-105 text-muted web:text-pretty">
                {description}
              </Text>
            )}
            <View className="mt-4 flex-row flex-wrap gap-2 empty:hidden">{children}</View>
          </View>
          {aside}
        </PaneContext>
      </View>
    </View>
  );
}

export function Points({ items }: { items: { description: string; icon: ReturnType<typeof icon>; title: string }[] }) {
  return (
    <View className="min-w-0 max-w-120 flex-1 gap-6">
      {items.map(({ description, icon: Icon, title }) => (
        <View key={title} className="flex-row gap-4">
          <View className="size-10 items-center justify-center rounded-full bg-surface">
            <Icon size={20} />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text subHeadline emphasized>
              {title}
            </Text>
            <Text footnote className="text-muted web:text-pretty">
              {description}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
