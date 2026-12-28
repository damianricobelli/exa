import React from "react";
import type { ComponentPropsWithoutRef, ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import AnimatedView from "./animated-view";
import Spinner from "./spinner";
import Text from "./text";
import { AlertTriangle } from "../../generated/icons/alert-triangle";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { Info } from "../../generated/icons/info";
import { X } from "../../generated/icons/x";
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
  const { icon: variantIcon, text } = variants[variant];
  const Icon = icon ?? variantIcon;
  return (
    <AnimatedView entering={FadeIn} exiting={exiting ?? undefined}>
      <Pressable
        accessible={onDismiss && !onPress ? false : undefined}
        role={onPress ? "button" : "alert"}
        aria-label={actionText ? `${title} ${actionText}` : title}
        aria-busy={loading}
        disabled={!onPress || loading}
        className={cn(
          "min-h-14 flex-row items-center gap-3 rounded-2xl bg-surface px-4 py-3.5",
          onPress && "active:bg-surface-secondary",
        )}
        onPress={onPress}
      >
        <Icon size={20} className={text} />
        <Text footnote className={cn("flex-1", text)}>
          {title}
        </Text>
        {onDismiss ? (
          <Pressable role="button" aria-label={t("Dismiss")} hitSlop={14} onPress={onDismiss}>
            <X size={18} className="text-subtle" />
          </Pressable>
        ) : loading ? (
          <Spinner className={text} />
        ) : (
          onPress && <ChevronRight size={18} className={variant === "info" ? "text-subtle" : text} />
        )}
      </Pressable>
    </AnimatedView>
  );
}

const variants = {
  error: { icon: AlertTriangle, text: "text-danger" },
  info: { icon: Info, text: "text-foreground" },
  warning: { icon: AlertTriangle, text: "text-warning" },
} as const;
