import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";

import { selectionAsync } from "expo-haptics";

import Text from "./text";
import { ArrowUpDown } from "../../generated/icons/arrow-up-down";
import reportError from "../../utils/report-error";

export default function AmountSwitch({ children, onPress }: { children: string; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      className="flex-row items-center gap-1.5 active:opacity-70"
      hitSlop={12}
      role="button"
      aria-label={t("Switch amount currency")}
      onPress={() => {
        selectionAsync().catch(reportError);
        onPress();
      }}
    >
      <Text footnote className="text-muted tabular-nums">
        {children}
      </Text>
      <ArrowUpDown size={16} className="text-muted" />
    </Pressable>
  );
}
