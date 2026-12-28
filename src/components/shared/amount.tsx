import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View, type ViewProps } from "react-native";

import { useQuery } from "@tanstack/react-query";

import Text from "./text";
import cn from "../../utils/cn";
import { dollar } from "../../utils/usd";

export default function Amount({
  amount,
  label,
  status = "neutral",
  ...properties
}: ViewProps & {
  amount: number;
  label?: string;
  status?: "danger" | "neutral" | "success";
}) {
  const {
    i18n: { language },
  } = useTranslation();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const formatted = amount.toLocaleString(language, {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const { small, large } = palette[status];
  const whole = formatted.slice(0, -3) || "0";
  const decimal = formatted.slice(-3);
  const web = Platform.OS === "web";
  const a11y = hidden ? "***" : (label ?? `${dollar(language)}${formatted}`);

  return (
    <View
      className="flex-row items-center relative overflow-hidden"
      aria-label={web ? undefined : a11y}
      tabIndex={0}
      {...properties}
    >
      <Text
        sensitive
        aria-label={web ? a11y : undefined}
        aria-hidden={!web}
        className="absolute opacity-0"
        pointerEvents="none"
      >
        {`${dollar(language)}${formatted}`}
      </Text>
      <Text aria-hidden className={cn("text-[17px] leading-[17px] ios:mb-1", small)} maxFontSizeMultiplier={1}>
        $
      </Text>
      <Text
        aria-hidden
        sensitive
        maxFontSizeMultiplier={1}
        numberOfLines={1}
        className={cn("text-[36px] leading-[36px]", large)}
      >
        {whole}
      </Text>
      <Text
        aria-hidden
        sensitive
        className={cn("text-[17px] leading-[17px] self-start mt-0.5 ios:mt-0", small)}
        maxFontSizeMultiplier={1}
      >
        {decimal}
      </Text>
    </View>
  );
}

const palette = {
  neutral: { small: "text-muted", large: "text-foreground" },
  danger: { small: "text-danger", large: "text-danger" },
  success: { small: "text-success", large: "text-success" },
};
