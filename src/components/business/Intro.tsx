import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import Article from "./Article";
import Help from "./Help";
import documents from "../../assets/images/documents.webp";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import errorToast from "../../utils/errorToast";
import { APIError } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import Image from "../shared/Image";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type useBeginKYC from "../../utils/useBeginKYC";

export default function Intro({
  beginKYC,
  beginning,
}: {
  beginKYC: ReturnType<typeof useBeginKYC>["mutate"];
  beginning: boolean;
}) {
  const { t } = useTranslation();
  return (
    <SafeView className="size-full bg-background">
      <View className="size-full p-4 gap-10">
        <View className="flex-1 justify-center gap-8">
          <View className="w-full aspect-square justify-center items-center">
            <Image source={documents} contentFit="contain" className="size-full" />
          </View>
          <View className="gap-4 px-4">
            <Text title emphasized className="text-center text-link">
              {t("Add your business details")}
            </Text>
            <Text footnote className="text-center text-subtle">
              {t("Your account is ready. We need a few details before you can start using it.")}
            </Text>
            <Article center id="18925751" label={t("What you need")} />
          </View>
        </View>
        <View className="gap-6">
          <Button
            disabled={beginning}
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
            <Button.Label>{t("Continue")}</Button.Label>
          </Button>
          <Help />
        </View>
      </View>
    </SafeView>
  );
}
