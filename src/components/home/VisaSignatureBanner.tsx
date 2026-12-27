import { Pressable } from "react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import AnimatedView from "../shared/AnimatedView";
import Image from "../shared/Image";
import Text from "../shared/Text";

export default function VisaSignatureBanner({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut} layout={LinearTransition} className="flex-1">
      <Pressable
        role="button"
        className="relative min-h-30 flex-1 flex-row items-center overflow-hidden rounded-2xl bg-card active:opacity-70"
        onPress={onPress}
      >
        <View className="p-4 gap-1 h-full flex-1">
          <View className="h-full justify-between items-start">
            <Text className="text-left text-white" maxFontSizeMultiplier={1} emphasized body>
              {t("Get your Visa Signature Exa Card")}
            </Text>
            <View className="flex-row self-start items-center gap-1">
              <Text emphasized footnote className="text-white" maxFontSizeMultiplier={1}>
                {t("Upgrade now")}
              </Text>
              <ArrowRight size={16} className="text-white" />
            </View>
          </View>
        </View>
        <View pointerEvents="none" className="h-full basis-[30%]">
          <Image
            source={{ uri: "https://assets.exactly.app/signature-banner.png" }}
            className="size-full"
            contentFit="cover"
          />
        </View>
      </Pressable>
    </AnimatedView>
  );
}
