import React from "react";
import { View } from "react-native";

import Text from "../shared/text";

export default function Summary({
  children,
  title,
  trailing,
}: {
  children: React.ReactNode;
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <View className="mb-8 flex-row flex-wrap items-end justify-between gap-4 px-5 pt-1">
      <View className="gap-1">
        <Text subHeadline role="heading" aria-level={1} className="text-muted">
          {title}
        </Text>
        {children}
      </View>
      {trailing}
    </View>
  );
}
