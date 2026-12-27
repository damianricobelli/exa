import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { FadeIn, FadeOut } from "react-native-reanimated";

import AnimatedView from "./AnimatedView";
import Text from "./Text";
import { AlertTriangle } from "../../generated/icons/AlertTriangle";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";

export default function LiquidationAlert() {
  const { t } = useTranslation();
  return (
    <AnimatedView
      entering={FadeIn}
      exiting={FadeOut}
      className="rounded-3xl flex-row bg-danger-soft justify-between items-center gap-3 flex-1"
    >
      <View className="p-6 bg-danger justify-center items-center rounded-tl-3xl rounded-bl-3xl w-[20%] h-full">
        <AlertTriangle size={32} className="text-danger-foreground" />
      </View>

      <View className="gap-3 p-6 flex-1">
        <Text className="text-[15px] text-danger-soft-foreground">
          {t("Some of your assets are at risk of being liquidated.")}
        </Text>
        <Pressable
          onPress={() => {
            presentArticle("9975910").catch(reportError);
          }}
        >
          <View className="flex-row gap-0.5 items-center">
            <Text className="text-danger-soft-foreground text-[15px] font-semibold">{t("Learn more")}</Text>
            <ChevronRight size={14} className="text-danger-soft-foreground" />
          </View>
        </Pressable>
      </View>
    </AnimatedView>
  );
}
