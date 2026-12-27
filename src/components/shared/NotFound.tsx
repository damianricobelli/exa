import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, View } from "react-native";

import { SplashScreen, useRouter, useUnstableGlobalHref } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import domain from "@exactly/common/domain";

import Image from "./Image";
import SafeView from "./SafeView";
import Button from "./StyledButton";
import Text from "./Text";
import errorImage from "../../assets/images/error.webp";
import { ExternalLink } from "../../generated/icons/ExternalLink";
import openBrowser from "../../utils/openBrowser";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";

import type { Credential } from "@exactly/common/validation";

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  const href = useUnstableGlobalHref();
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });

  useEffect(() => {
    SplashScreen.hideAsync().catch(reportError);
  }, []);

  return (
    <SafeView className="size-full gap-4 p-4 bg-background">
      <View className="flex-1 gap-10">
        <View className="flex-1 justify-center gap-3">
          <Image source={errorImage} contentFit="contain" className="w-full aspect-square shrink px-12" />
          <View className="gap-6">
            <Text emphasized className="text-center text-link" title>
              {t("We couldn’t find that page")}
            </Text>
            <Text className="text-muted text-center" footnote>
              {t("The link you followed doesn’t match any screen in the app.")}
            </Text>
          </View>
        </View>
      </View>
      <View className="pb-10 gap-4">
        {Platform.OS !== "web" && (
          <Button
            onPress={() => {
              openBrowser(`https://${domain}${href}`).catch(reportError);
            }}
          >
            <Button.Label>{t("Open in browser")}</Button.Label>
          </Button>
        )}
        <Pressable
          onPress={() => {
            queryClient.removeQueries({ queryKey: ["deeplink"] });
            router.replace(credential ? "/(main)/(home)" : "/(auth)");
          }}
        >
          <Text emphasized footnote className="text-center text-link">
            {t("Go home")}
          </Text>
        </Pressable>
      </View>
    </SafeView>
  );
}
