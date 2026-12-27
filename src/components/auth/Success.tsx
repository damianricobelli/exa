import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import accountCreated from "../../assets/images/account-created.webp";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import Image from "../shared/Image";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Success() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SafeView className="size-full bg-background">
      <View className="size-full p-4">
        <View className="justify-center items-center grow shrink">
          <Image source={accountCreated} contentFit="contain" className="w-full aspect-square shrink px-6" />
          <View className="gap-6 justify-center">
            <Text emphasized title className="text-link text-center">
              {t("Account created successfully!")}
            </Text>
          </View>
        </View>
        <View>
          <View className="flex-row self-stretch">
            <Button
              className="flex-1 mt-4 mb-6"
              onPress={() => {
                router.replace("/(main)/(home)");
              }}
            >
              <Button.Label>{t("Get started")}</Button.Label>
            </Button>
          </View>
        </View>
      </View>
    </SafeView>
  );
}
