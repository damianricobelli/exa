import React from "react";
import { View } from "react-native";

import Spinner from "./spinner";
import Text from "./text";

import type icon from "./icon";

export default function Prompt({
  children,
  description,
  icon: Icon,
  title,
}: {
  children?: React.ReactNode;
  description?: string;
  icon?: ReturnType<typeof icon>;
  title: string;
}) {
  return (
    <View className="gap-5 px-5 pt-7">
      <View className="items-center gap-3" aria-live="polite">
        <View className="size-18 items-center justify-center rounded-full bg-surface">
          {Icon ? <Icon size={32} /> : <Spinner size="lg" className="text-foreground" />}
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
      {!!children && <View className="gap-2 pt-7">{children}</View>}
    </View>
  );
}
