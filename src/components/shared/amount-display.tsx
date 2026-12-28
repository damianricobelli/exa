import React from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View } from "react-native";

import Caret from "./caret";
import Text from "./text";
import cn from "../../utils/cn";
import groupDigits from "../../utils/group-digits";
import separatorOf from "../../utils/separator-of";

export default function AmountDisplay({
  className,
  editable = false,
  prefix = "",
  size: largest = 56,
  suffix = "",
  value,
}: {
  className?: string;
  editable?: boolean;
  prefix?: string;
  size?: number;
  suffix?: string;
  value: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { width } = useWindowDimensions();
  const [integer, fraction] = value.split(".");
  const text = `${prefix}${groupDigits(integer ?? "", language)}${fraction === undefined ? "" : `${separatorOf(language)}${fraction}`}${suffix}`;
  const size = Math.min(largest, Math.floor((Math.min(width, 480) - 48) / (text.length * 0.58)));
  return (
    <View className="flex-row items-center justify-center">
      <Text
        emphasized
        aria-label={`${t("Amount")}, ${text}`}
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        className={cn("text-center tabular-nums", value ? "text-foreground" : "text-subtle", className)}
        style={{ fontSize: size, lineHeight: Math.round(largest * 1.1), letterSpacing: size * -0.02 }}
      >
        {text}
      </Text>
      {editable && <Caret height={size * 0.8} />}
    </View>
  );
}
