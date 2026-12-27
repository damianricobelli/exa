import React from "react";
import type { ComponentPropsWithoutRef, ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import AnimatedView from "./AnimatedView";
import Spinner from "./Spinner";
import Text from "./Text";
import { AlertTriangle } from "../../generated/icons/AlertTriangle";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { Info } from "../../generated/icons/Info";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";

export default function InfoAlert({
  title,
  actionText,
  loading,
  onPress,
  onDismiss,
  variant = "info",
  icon,
  exiting = FadeOut,
}: {
  actionText?: string;
  exiting?: null | typeof FadeOut;
  icon?: ComponentType<ComponentPropsWithoutRef<typeof Info>>;
  loading?: boolean;
  onDismiss?: () => void;
  onPress?: () => void;
  title: string;
  variant?: keyof typeof variants;
}) {
  const { t } = useTranslation();
  const { background, icon: variantIcon, text } = variants[variant];
  const Icon = icon ?? variantIcon;
  return (
    <AnimatedView
      entering={FadeIn}
      exiting={exiting ?? undefined}
      className={cn("flex-row rounded-xl overflow-hidden", background)}
    >
      <View className="pl-4 pt-4">
        <Icon size={20} className={text} />
      </View>
      <View className="gap-1 p-4 pl-3 flex-1">
        <View className="flex-row gap-2 items-start">
          <Text subHeadline className={cn("flex-1", text)}>
            {title}
          </Text>
          {onDismiss && (
            <Pressable role="button" aria-label={t("Dismiss")} hitSlop={14} onPress={onDismiss}>
              <X size={16} className={text} />
            </Pressable>
          )}
        </View>
        <Pressable
          disabled={loading}
          onPress={() => {
            onPress?.();
          }}
        >
          {actionText && (
            <View className="flex-row gap-0.5 items-center">
              <Text emphasized subHeadline className={text}>
                {actionText}
              </Text>
              {loading ? <Spinner className={text} /> : <ChevronRight size={16} className={text} strokeWidth={3} />}
            </View>
          )}
        </Pressable>
      </View>
    </AnimatedView>
  );
}

const variants = {
  error: { background: "bg-danger-soft", icon: AlertTriangle, text: "text-danger-soft-foreground" },
  info: { background: "bg-info-soft", icon: Info, text: "text-info-soft-foreground" },
  warning: { background: "bg-warning-soft", icon: AlertTriangle, text: "text-warning-soft-foreground" },
} as const;
