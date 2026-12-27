import React from "react";
import { Pressable, View } from "react-native";

import cn from "../../utils/cn";
import Text from "../shared/Text";

export default function Row({
  icon,
  title,
  description,
  disabled,
  link,
  tag,
  onPress,
}: {
  description?: string;
  disabled?: boolean;
  icon: React.ReactNode;
  link?: React.ReactNode;
  onPress?: () => void;
  tag?: React.ReactNode;
  title: string;
}) {
  const row = (
    <Pressable role={onPress ? "button" : undefined} disabled={!onPress} onPress={onPress}>
      <View className={cn("flex-row items-center gap-2 px-3", disabled && "opacity-50")}>
        {icon}
        <View className="flex-1 gap-1">
          <Text emphasized subHeadline>
            {title}
          </Text>
          {description && (
            <Text caption className="text-muted">
              {description}
            </Text>
          )}
        </View>
        <View>{tag}</View>
      </View>
    </Pressable>
  );
  if (!link) return row;
  return (
    <View className="gap-2">
      {row}
      <View className="flex-row gap-2 px-3">
        <View className="w-5" />
        {link}
      </View>
    </View>
  );
}
