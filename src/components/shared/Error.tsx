import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import * as Sentry from "@sentry/react-native";

import Image from "./Image";
import SafeView from "./SafeView";
import Button from "./StyledButton";
import Text from "./Text";
import errorImage from "../../assets/images/error.webp";
import { File } from "../../generated/icons/File";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";

export default function Error({ resetError }: { resetError: () => void }) {
  const { t } = useTranslation();
  return (
    <SafeView className="size-full gap-4 p-4 bg-background">
      <View className="flex-1 gap-10">
        <View className="flex-1 justify-center gap-3">
          <Image source={errorImage} contentFit="contain" className="w-full aspect-square shrink px-12" />
          <View className="gap-6">
            <Text emphasized className="text-center text-link" title>
              {t("Something’s not working as expected")}
            </Text>
            <Text className="text-muted text-center" footnote>
              <Trans
                i18nKey="Check out our <x>X</x> or <discord>Discord</discord> for updates—or report the issue so we can take a closer look."
                components={{
                  x: (
                    <Text
                      footnote
                      className="underline text-link"
                      role="link"
                      aria-label={t("Open Exa on X")}
                      onPress={() => {
                        openBrowser("https://x.com/Exa_App").catch(reportError);
                      }}
                    />
                  ),
                  discord: (
                    <Text
                      footnote
                      className="underline text-link"
                      role="link"
                      aria-label={t("Open Exa Discord")}
                      onPress={() => {
                        openBrowser("https://discord.gg/fBdVmbH38Y").catch(reportError);
                      }}
                    />
                  ),
                }}
              />
            </Text>
          </View>
        </View>
      </View>
      <View className="pb-10 gap-4">
        <Button
          onPress={() => {
            Sentry.showFeedbackWidget();
          }}
        >
          <Button.Label>{t("Send error report")}</Button.Label>
        </Button>
        <Pressable
          onPress={() => {
            resetError();
          }}
        >
          <Text emphasized footnote className="text-center text-link">
            {t("Retry")}
          </Text>
        </Pressable>
      </View>
    </SafeView>
  );
}
