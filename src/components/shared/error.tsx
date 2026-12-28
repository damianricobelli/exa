import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import * as Sentry from "@sentry/react-native";

import Footer from "./footer";
import Prompt from "./prompt";
import SafeView from "./safe-view";
import Button from "./styled-button";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { WifiOff } from "../../generated/icons/wifi-off";
import useOnline from "../../utils/use-online";

export default function Error({ resetError }: { resetError: () => void }) {
  const { t } = useTranslation();
  const online = useOnline();
  return (
    <SafeView className="size-full bg-background">
      <View className="flex-1 justify-center">
        <Prompt
          icon={online ? CircleAlert : WifiOff}
          title={online ? t("Something’s not working as expected") : t("No internet connection")}
          description={
            online
              ? t("Your money is safe. Try again, and if it keeps happening send us a report.")
              : t("Check your connection and try again.")
          }
        />
      </View>
      <Footer>
        <Button
          onPress={() => {
            if (Platform.OS === "web" && online) window.location.reload();
            else resetError();
          }}
        >
          <Button.Label>{t("Try again")}</Button.Label>
        </Button>
        {online && (
          <Button
            variant="secondary"
            onPress={() => {
              Sentry.showFeedbackWidget();
            }}
          >
            <Button.Label>{t("Send error report")}</Button.Label>
          </Button>
        )}
      </Footer>
    </SafeView>
  );
}
