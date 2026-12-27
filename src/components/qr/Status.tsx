import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import ResultView from "../shared/ResultView";
import ExaSpinner from "../shared/Spinner";
import Text from "../shared/Text";

export default function Status({
  amount,
  children,
  description,
  onClose,
  title,
  usdc,
  variant,
}: {
  amount?: string;
  children?: React.ReactNode;
  description?: string;
  onClose?: () => void;
  title: React.ReactNode;
  usdc?: string;
  variant: "error" | "pending" | "success";
}) {
  const { t } = useTranslation();
  return (
    <ResultView>
      <View className="flex-1">
        <View className="gap-10 pb-16">
          {onClose ? (
            <IconButton className="self-start" icon={X} aria-label={t("Close")} onPress={onClose} />
          ) : (
            <View className="h-6" />
          )}
          <View className="flex-row justify-center items-center">
            <View
              className={cn(
                "items-center justify-center rounded-xl size-20",
                variant === "success"
                  ? "bg-success-soft"
                  : variant === "error"
                    ? "bg-danger-soft"
                    : "bg-surface-secondary",
              )}
            >
              {variant === "success" ? (
                <Check size={48} className="text-success" strokeWidth={2} />
              ) : variant === "error" ? (
                <X size={48} className="text-danger" strokeWidth={2} />
              ) : (
                <ExaSpinner size="lg" className="text-foreground" />
              )}
            </View>
          </View>
          <View className="gap-4 items-center">
            <Text headline className="text-center">
              {title}
            </Text>
            {amount && (
              <Text title emphasized>
                {amount}
              </Text>
            )}
            {usdc && (
              <View className="flex-row gap-1 items-center">
                <AssetLogo symbol="USDC" width={16} height={16} />
                <Text footnote className="text-muted">
                  {usdc}
                </Text>
              </View>
            )}
            {description && (
              <Text subHeadline className="text-muted text-center">
                {description}
              </Text>
            )}
          </View>
        </View>
        <View className="flex-1 justify-end items-center gap-4">{children}</View>
      </View>
    </ResultView>
  );
}
