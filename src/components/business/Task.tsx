import React from "react";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Spinner from "../shared/Spinner";

export default function Task({
  icon,
  tag,
  title,
  description,
  action,
  disabled,
  link,
  loading,
  onPress,
}: {
  action: string;
  description: string;
  disabled?: boolean;
  icon: React.ReactNode;
  link?: React.ReactNode;
  loading?: boolean;
  onPress?: () => void;
  tag?: React.ReactElement;
  title: string;
}) {
  return (
    <View
      className={cn("bg-surface rounded-2xl pt-5 pb-4 px-3 gap-5", disabled && "opacity-50")}
      pointerEvents={disabled ? "none" : "auto"}
    >
      <View className="gap-3">
        {tag && <View className="flex-row pl-8">{tag}</View>}
        <View className="flex-row items-center gap-3">
          {icon}
          <View className="flex-1 gap-3">
            <Text emphasized subHeadline>
              {title}
            </Text>
            <Text footnote className="text-muted">
              {description}
            </Text>
            {link}
          </View>
        </View>
      </View>
      <Pressable
        role="button"
        hitSlop={15}
        disabled={!onPress || loading}
        onPress={onPress}
        style={{ alignSelf: "flex-start" }}
      >
        <View className="flex-row items-center gap-1 pl-8">
          <Text emphasized footnote className={onPress ? "text-link" : "text-subtle"}>
            {action}
          </Text>
          {loading ? (
            <Spinner className="text-link" />
          ) : (
            <ChevronRight size={16} className={onPress ? "text-link" : "text-subtle"} />
          )}
        </View>
      </Pressable>
    </View>
  );
}
