import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import Article from "./Article";
import Help from "./Help";
import { Building2 } from "../../generated/icons/Building2";
import errorToast from "../../utils/errorToast";
import { APIError } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import Prompt from "../shared/Prompt";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";

import type useBeginKYC from "../../utils/useBeginKYC";

export default function Intro({
  beginKYC,
  beginning,
}: {
  beginKYC: ReturnType<typeof useBeginKYC>["mutate"];
  beginning: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Business")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(main)/(tabs)");
        }}
      />
      <View className="flex-1">
        <Prompt
          icon={Building2}
          title={t("Add your business details")}
          description={t("Your account is ready. We need a few details before you can start using it.")}
        >
          <Article center id="18925751" label={t("What you need")} />
        </Prompt>
      </View>
      <Footer>
        <Help />
        <Button
          loading={beginning}
          onPress={() => {
            beginKYC(undefined, {
              onError(error) {
                if (error instanceof APIError && error.code === 400) return;
                errorToast(error, t("Error verifying business"), { duration: 1000 });
                reportError(error);
              },
            });
          }}
        >
          <Button.Label>{t("Verify my business")}</Button.Label>
        </Button>
      </Footer>
    </SafeView>
  );
}
