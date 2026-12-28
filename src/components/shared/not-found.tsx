import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import { SplashScreen, useRouter, useUnstableGlobalHref } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import domain from "@exactly/common/domain";

import Footer from "./footer";
import Prompt from "./prompt";
import SafeView from "./safe-view";
import Button from "./styled-button";
import { SearchX } from "../../generated/icons/search-x";
import openBrowser from "../../utils/open-browser";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";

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
    <SafeView className="size-full bg-background">
      <View className="flex-1 justify-center web:desktop:flex-none web:desktop:pt-[24vh]">
        <Prompt
          icon={SearchX}
          title={t("We couldn’t find that page")}
          description={t("The link you followed doesn’t match any screen in the app.")}
        />
      </View>
      <Footer className="web:desktop:items-center">
        <Button
          onPress={() => {
            queryClient.removeQueries({ queryKey: ["deeplink"] });
            router.replace(credential ? "/(main)/(tabs)" : "/(auth)");
          }}
        >
          <Button.Label>{t("Go home")}</Button.Label>
        </Button>
        {Platform.OS !== "web" && (
          <Button
            variant="secondary"
            onPress={() => {
              openBrowser(`https://${domain}${href}`).catch(reportError);
            }}
          >
            <Button.Label>{t("Open in browser")}</Button.Label>
          </Button>
        )}
      </Footer>
    </SafeView>
  );
}
