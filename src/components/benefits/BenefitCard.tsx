import useColor from "../../utils/useColor";
import React, { memo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import Text from "../shared/Text";

import type { Benefit } from "./BenefitsSection";

type BenefitCardProperties = {
  benefit: Benefit;
  onPress: () => void;
};

export default memo(function BenefitCard({ benefit, onPress }: BenefitCardProperties) {
  const { t } = useTranslation();
  const foreground = useColor("foreground");
  const BenefitLogo = benefit.logo;
  return (
    <Pressable
      className="rounded-xl bg-surface p-4 h-40 justify-between active:opacity-70 overflow-hidden"
      role="button"
      aria-label={t(benefit.title)}
      onPress={onPress}
    >
      <benefit.Background />
      <View className="gap-3 max-w-[60%]">
        <View className="flex-row items-center gap-1">
          <BenefitLogo width={20} height={20} color={foreground} />
          <Text subHeadline className="text-muted shrink" numberOfLines={1} adjustsFontSizeToFit>
            {t(benefit.partner)}
          </Text>
        </View>
        <Text emphasized title2 numberOfLines={2} adjustsFontSizeToFit>
          {t(benefit.title)}
        </Text>
      </View>
      <View className="flex-row justify-between">
        <View className="flex-row items-center gap-0.5">
          <Text emphasized footnote className="text-link">
            {benefit.linkText ? t(benefit.linkText) : t("Get now")}
          </Text>
          <ChevronRight className="text-link" size={16} />
        </View>
      </View>
    </Pressable>
  );
});
