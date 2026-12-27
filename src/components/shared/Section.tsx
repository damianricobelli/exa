import React from "react";
import { View } from "react-native";

import Text from "./Text";
import TextButton from "./TextButton";

export default function Section({
  action,
  children,
  onPress,
  title,
}: {
  action?: string;
  children: React.ReactNode;
  onPress?: () => void;
  title: string;
}) {
  return (
    <View className="gap-1">
      <View className="min-h-11 flex-row items-center justify-between gap-4 px-4">
        <Text headline emphasized role="heading">
          {title}
        </Text>
        {action && onPress && (
          <TextButton footnote aria-label={`${title}, ${action}`} onPress={onPress}>
            {action}
          </TextButton>
        )}
      </View>
      {children}
    </View>
  );
}
