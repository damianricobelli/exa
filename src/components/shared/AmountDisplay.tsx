import React from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions } from "react-native";

import Text from "./Text";
import cn from "../../utils/cn";
import separatorOf from "../../utils/separatorOf";

export default function AmountDisplay({
  className,
  prefix = "",
  suffix = "",
  value,
}: {
  className?: string;
  prefix?: string;
  suffix?: string;
  value: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { width } = useWindowDimensions();
  const [integer, fraction] = value.split(".");
  const text = `${prefix}${BigInt(integer || "0").toLocaleString(language, { useGrouping: "always" } as object)}${fraction === undefined ? "" : `${separatorOf(language)}${fraction}`}${suffix}`;
  return (
    <Text
      aria-label={`${t("Amount")}, ${text}`}
      numberOfLines={1}
      maxFontSizeMultiplier={1}
      className={cn("text-center tabular-nums", value ? "text-foreground" : "text-subtle", className)}
      style={{ fontSize: Math.min(56, Math.floor((Math.min(width, 480) - 32) / (text.length * 0.58))), lineHeight: 64 }}
    >
      {text}
    </Text>
  );
}
