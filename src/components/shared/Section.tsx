import React from "react";
import { View } from "react-native";

import Text from "./Text";
import TextButton from "./TextButton";
import cn from "../../utils/cn";

export default function Section({
  action,
  children,
  className,
  onPress,
  title,
}: {
  action?: string;
  children: React.ReactNode;
  className?: string;
  onPress?: () => void;
  title: string;
}) {
  return (
    <View className={className}>
      <View className={cn("flex-row items-center justify-between gap-4 px-5", action && "min-h-11")}>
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
