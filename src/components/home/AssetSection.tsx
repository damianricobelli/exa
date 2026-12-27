import React, { type ReactNode } from "react";
import { View } from "react-native";

import Text from "../shared/Text";

export default function AssetSection({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description: string;
  title?: string;
}) {
  return (
    <View className="py-2">
      {title ? (
        <View className="p-4 gap-1">
          <Text emphasized headline>
            {title}
          </Text>
          <Text footnote className="text-muted">
            {description}
          </Text>
        </View>
      ) : null}
      <View className="px-4 pt-4 pb-5 gap-8">{children}</View>
    </View>
  );
}
