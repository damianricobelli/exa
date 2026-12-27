import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Empty() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View className="flex-1 items-center justify-center gap-6 p-8">
      <Text subHeadline className="text-center text-muted">
        {t("Your deposits, purchases and transfers will show up here.")}
      </Text>
      <Button
        className="px-8"
        onPress={() => {
          router.push("/add-funds");
        }}
      >
        <Button.Label>{t("Deposit")}</Button.Label>
      </Button>
    </View>
  );
}
