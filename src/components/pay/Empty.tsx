import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import exaCardBlob from "../../assets/images/exa-card-blob.svg";
import exaCard from "../../assets/images/exa-card.svg";
import Text from "../shared/Text";
import ThemedSvg from "../shared/ThemedSvg";

export default function Empty() {
  const { t } = useTranslation();
  return (
    <View className="size-full p-6 items-center justify-center bg-background">
      <View className="gap-8 items-center justify-center">
        <View className="w-full aspect-square justify-center items-center relative">
          <View style={StyleSheet.absoluteFill}>
            <ThemedSvg xml={exaCardBlob} width="100%" height="100%" />
          </View>
          <View style={StyleSheet.absoluteFill}>
            <ThemedSvg xml={exaCard} width="100%" height="100%" />
          </View>
        </View>
        <View className="items-center justify-center gap-8">
          <Text emphasized title className="text-link text-center">
            {t("No payments pending")}
          </Text>
          <Text footnote className="text-muted text-center">
            {t("You’re all caught up! Start using your card in Pay Later mode to see payments listed here.")}
          </Text>
        </View>
      </View>
    </View>
  );
}
