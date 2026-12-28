import React from "react";
import { View } from "react-native";

import Text from "./text";
import TextButton from "./text-button";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Section({
  action,
  children,
  className,
  icon: Icon,
  onPress,
  title,
}: {
  action?: string;
  children: React.ReactNode;
  className?: string;
  icon?: ReturnType<typeof icon>;
  onPress?: () => void;
  title: string;
}) {
  return (
    <View className={className}>
      <View className={cn("flex-row items-center justify-between gap-4 px-5 web:desktop:mb-2", action && "min-h-11")}>
        <Text headline emphasized role="heading">
          {title}
        </Text>
        {action && onPress && (
          <TextButton footnote icon={Icon} aria-label={`${title}, ${action}`} onPress={onPress}>
            {action}
          </TextButton>
        )}
      </View>
      {children}
    </View>
  );
}
