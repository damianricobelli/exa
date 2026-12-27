import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type icon from "../shared/icon";

export default function Task({
  icon: Icon,
  issue,
  title,
  description,
  action,
  disabled,
  link,
  loading,
  onPress,
  secondary,
}: {
  action: string;
  description: string;
  disabled?: boolean;
  icon: ReturnType<typeof icon>;
  issue?: boolean;
  link?: React.ReactNode;
  loading?: boolean;
  onPress?: () => void;
  secondary?: boolean;
  title: string;
}) {
  return (
    <View
      className={cn("mx-5 gap-4 rounded-3xl bg-surface p-5", disabled && "opacity-50")}
      pointerEvents={disabled ? "none" : "auto"}
    >
      <View className="flex-row gap-3">
        <Icon size={24} className={issue ? "text-danger" : undefined} />
        <View className="flex-1 gap-1.5">
          <Text subHeadline emphasized>
            {title}
          </Text>
          <Text footnote className={issue ? "text-danger" : "text-muted"}>
            {description}
          </Text>
          {link}
        </View>
      </View>
      <Button
        disabled={!onPress}
        loading={loading}
        variant={secondary ? "secondary" : "primary"}
        className={secondary ? "bg-surface-secondary" : undefined}
        onPress={onPress}
      >
        <Button.Label>{action}</Button.Label>
      </Button>
    </View>
  );
}
