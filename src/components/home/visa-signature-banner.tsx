import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { ArrowRight } from "../../generated/icons/arrow-right";
import AnimatedView from "../shared/animated-view";
import Image from "../shared/image";
import Text from "../shared/text";

export default function VisaSignatureBanner({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut} layout={LinearTransition} className="flex-1">
      <Pressable
        role="button"
        className="relative min-h-30 flex-1 flex-row overflow-hidden rounded-2xl bg-card active:opacity-70"
        onPress={onPress}
      >
        <View className="flex-1 items-start justify-between gap-1 px-5 py-4">
          <Text className="text-left text-white" maxFontSizeMultiplier={1} emphasized body>
            {t("Get your Visa Signature Exa Card")}
          </Text>
          <View className="flex-row items-center gap-1">
            <Text emphasized footnote className="text-white" maxFontSizeMultiplier={1}>
              {t("Upgrade now")}
            </Text>
            <ArrowRight size={16} className="text-white" />
          </View>
        </View>
        <View pointerEvents="none" className="basis-[30%]">
          <Image
            source={{ uri: "https://assets.exactly.app/signature-banner.png" }}
            className="absolute inset-0"
            contentFit="cover"
          />
        </View>
      </Pressable>
    </AnimatedView>
  );
}
