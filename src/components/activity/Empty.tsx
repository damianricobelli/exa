import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import activityEmpty from "../../assets/images/activity-empty.webp";
import Image from "../shared/Image";
import Text from "../shared/Text";

export default function Empty() {
  const { t } = useTranslation();
  return (
    <View className="size-full p-6 items-center justify-center bg-background">
      <View className="gap-8 items-center justify-center">
        <Image source={activityEmpty} contentFit="contain" className="w-full aspect-square px-10" />
        <View className="items-center justify-center gap-8">
          <Text emphasized title className="text-link text-center">
            {t("No activity yet")}
          </Text>
          <Text footnote className="text-muted text-center">
            {t(
              "Nothing to see here for now. Once you add funds or make a payment, all your account activity will appear in this section.",
            )}
          </Text>
        </View>
      </View>
    </View>
  );
}
