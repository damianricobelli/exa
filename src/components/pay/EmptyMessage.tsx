import React from "react";
import { View } from "react-native";

import Text from "../shared/Text";

export default function EmptyMessage({
  emoji,
  title,
  description,
}: {
  description: string;
  emoji: string;
  title: string;
}) {
  return (
    <View className="items-center gap-5 p-6">
      <Text title aria-hidden>
        {emoji}
      </Text>
      <Text emphasized headline className="text-link text-center">
        {title}
      </Text>
      <Text subHeadline className="text-muted text-center">
        {description}
      </Text>
    </View>
  );
}
