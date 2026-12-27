import React from "react";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Spinner from "../shared/Spinner";

export default function AddFundsOption({
  badge,
  icon,
  title,
  subtitle,
  disabled,
  loading,
  onPress,
}: {
  badge?: string;
  disabled?: boolean;
  icon: React.ReactElement;
  loading?: boolean;
  onPress: () => void;
  subtitle?: string;
  title: string;
}) {
  return (
    <Pressable
      className={cn("p-5 bg-surface rounded-2xl border border-border", disabled && "opacity-50")}
      aria-disabled={disabled}
      onPress={disabled ? undefined : onPress}
    >
      <View className="flex-row items-center gap-3 justify-between">
        <View className="flex-row gap-3 items-center flex-1">
          <View className="w-10 h-10 bg-accent-soft rounded-xl p-2 items-center justify-center">{icon}</View>
          <View className="flex-1">
            <Text emphasized headline>
              {title}
            </Text>
            {!!subtitle && (
              <Text footnote className="text-muted">
                {subtitle}
              </Text>
            )}
          </View>
        </View>
        {!!badge && (
          <View className="bg-success rounded-sm px-1 py-0.5">
            <Text emphasized caption2 className="text-success-foreground uppercase">
              {badge}
            </Text>
          </View>
        )}
        <View>
          {loading ? <Spinner size="sm" className="text-link" /> : <ChevronRight size={24} className="text-link" />}
        </View>
      </View>
    </Pressable>
  );
}
