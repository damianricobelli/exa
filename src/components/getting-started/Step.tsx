import React from "react";
import { Pressable, View } from "react-native";

import { Check } from "../../generated/icons/Check";
import cn from "../../utils/cn";
import Text from "../shared/Text";

export default function Step({
  title,
  description,
  icon,
  action,
  onPress,
  status,
  tag,
}: {
  action?: string;
  description?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
  status: "completed" | "failed" | "pending" | "review";
  tag?: string;
  title: string;
}) {
  if (status === "completed") {
    return (
      <View className="flex-row bg-success-soft items-center p-5 rounded-xl border border-success gap-3">
        <View className="w-5 h-5 rounded-full bg-success border border-success items-center justify-center">
          <Check size={12} strokeWidth={4} className="text-success-foreground" />
        </View>
        <Text emphasized subHeadline className="text-success-soft-foreground">
          {title}
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-row bg-surface items-center p-5 rounded-xl gap-3">
      {icon}
      <View className="gap-5 grow basis-0">
        {tag && (
          <View
            className={cn(
              "flex-row self-start rounded-sm px-1 py-0.5",
              status === "failed" ? "bg-danger" : "bg-warning",
            )}
          >
            <Text
              emphasized
              caption2
              className={status === "failed" ? "text-danger-foreground" : "text-warning-foreground"}
            >
              {tag}
            </Text>
          </View>
        )}
        <View className="gap-3">
          <Text emphasized subHeadline>
            {title}
          </Text>
          <Text footnote className="text-muted">
            {description}
          </Text>
        </View>
        {action && (
          <Pressable hitSlop={15} onPress={onPress}>
            <Text emphasized footnote className="text-link">
              {action}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
