import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import Tag from "./Tag";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { Clock } from "../../generated/icons/Clock";
import { ClockAlert } from "../../generated/icons/ClockAlert";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function Banner({
  step,
  title,
  description,
  onPress,
}: {
  description: string;
  onPress: () => void;
  step: "action" | "failed" | "pending" | "review" | "unavailable";
  title: string;
}) {
  const { t } = useTranslation();
  const error = step === "action" || step === "failed" || step === "unavailable";
  if (step === "pending") {
    return (
      <Pressable role="button" onPress={onPress} style={{ alignSelf: "stretch" }}>
        <View className="flex-row bg-accent-soft border border-accent rounded-xl p-4 items-center gap-2">
          <View className="flex-1 gap-1">
            <Text emphasized headline className="text-link">
              {title}
            </Text>
            <Text footnote className="text-link">
              {description}
            </Text>
          </View>
          <ChevronRight size={24} className="text-link" />
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable role="button" onPress={onPress} style={{ alignSelf: "stretch" }}>
      <View className="flex-row bg-surface rounded-xl p-4 items-center gap-4">
        <View
          className={cn(
            "w-10 h-10 rounded-xl items-center justify-center",
            error ? "bg-danger-soft" : "bg-warning-soft",
          )}
        >
          {error ? <ClockAlert size={24} className="text-danger" /> : <Clock size={24} className="text-warning" />}
        </View>
        <View className="flex-1 gap-1">
          <Tag
            label={
              {
                action: t("Action needed"),
                failed: t("Failed"),
                unavailable: t("Not available"),
                review: t("In review"),
              }[step]
            }
            variant={error ? "error" : "warning"}
          />
          <Text emphasized headline>
            {title}
          </Text>
          <Text footnote className="text-muted">
            {description}
          </Text>
        </View>
        <ChevronRight size={24} className={error ? "text-danger" : "text-warning"} />
      </View>
    </Pressable>
  );
}
