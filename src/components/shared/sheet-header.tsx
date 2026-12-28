import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import IconButton from "./icon-button";
import Text from "./text";
import { X } from "../../generated/icons/x";
import useDesktop from "../../utils/use-desktop";

export default function SheetHeader({
  compact = false,
  onClose,
  title,
}: {
  compact?: boolean;
  onClose?: () => void;
  title: string;
}) {
  const { t } = useTranslation();
  if (useDesktop() && compact) {
    return (
      <Text role="heading" emphasized className="px-5 pt-4 pb-1.5 text-[1rem] leading-5">
        {title}
      </Text>
    );
  }
  return (
    <View className="min-h-18 flex-row items-center gap-3 pt-3 pr-3.5 pl-5">
      <Text role="heading" title3 emphasized className="flex-1">
        {title}
      </Text>
      {onClose && <IconButton icon={X} aria-label={t("Close")} onPress={onClose} />}
    </View>
  );
}
