import React from "react";
import type { ComponentPropsWithoutRef, ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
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
  const label = actionText ? `${title} ${actionText}` : title;
  const content = (
    <>
      <Icon size={20} className={text} />
      <Text footnote className={cn("flex-1", text)}>
        {title}
      </Text>
      {onDismiss ? (
        <Pressable role="button" aria-label={t("Dismiss")} className="-m-3.5 p-3.5" onPress={onDismiss}>
          <X size={18} className="text-subtle" />
        </Pressable>
      ) : loading ? (
        <Spinner className={text} />
      ) : (
        onPress && <ChevronRight size={18} className={variant === "info" ? "text-subtle" : text} />
      )}
    </>
  );
  return (
    <AnimatedView entering={FadeIn} exiting={exiting ?? undefined}>
      {onPress ? (
        <Pressable
          role="button"
          aria-label={label}
          aria-busy={loading}
          disabled={loading}
          className={cn(container, "active:bg-surface-secondary")}
          onPress={onPress}
        >
          {content}
        </Pressable>
      ) : (
        <View accessible={!onDismiss} role="alert" aria-label={label} aria-busy={loading} className={container}>
          {content}
        </View>
      )}
    </AnimatedView>
  );
}

const container = "min-h-14 flex-row items-center gap-3 rounded-2xl bg-surface px-4 py-3.5";

const variants = {
  error: { icon: AlertTriangle, text: "text-danger" },
  info: { icon: Info, text: "text-foreground" },
  warning: { icon: AlertTriangle, text: "text-warning" },
} as const;
