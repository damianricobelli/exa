import React from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, Pressable, View } from "react-native";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";

import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { IdCard } from "../../generated/icons/IdCard";
import errorToast from "../../utils/errorToast";
import reportError from "../../utils/reportError";
import useOnboardingSteps from "../../utils/useOnboardingSteps";
import AnimatedView from "../shared/AnimatedView";
import Text from "../shared/Text";
import Spinner from "../shared/Spinner";

import type useBeginKYC from "../../utils/useBeginKYC";
import type { KYCState } from "../../utils/useKYC";

export default function GettingStarted({
  beginKYC,
  beginning,
  isDeployed,
  kyc,
}: {
  beginKYC: ReturnType<typeof useBeginKYC>["mutate"];
  beginning: boolean;
  isDeployed: boolean;
  kyc: KYCState;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const step = useOnboardingSteps({ kyc, isDeployed }).find(({ status }) => status !== "completed");
  function handleStepPress() {
    if (beginning) return;
    switch (step?.status === "pending" ? step.id : undefined) {
      case "add-funds":
        router.push("/add-funds");
        break;
      case "verify-identity":
        beginKYC(undefined, {
          onError(error) {
            errorToast(error, t("Error verifying identity"), { duration: 1000 });
            reportError(error);
          },
        });
        break;
      default:
        router.push("/getting-started");
    }
  }

  return (
    <AnimatedView
      entering={FadeIn}
      exiting={FadeOut}
      layout={LinearTransition}
      className="bg-accent-soft border border-accent rounded-xl"
    >
      <View className="flex-row justify-between items-center p-4">
        <Text emphasized headline className="text-link" maxFontSizeMultiplier={1.3}>
          {t("Getting Started")}
        </Text>
        <Pressable hitSlop={15}>
          <View className="flex-row gap-0.5 items-center">
            <Pressable
              hitSlop={15}
              onPress={() => {
                router.push("/getting-started");
              }}
            >
              <Text emphasized footnote className="text-link">
                {t("View all steps")}
              </Text>
            </Pressable>
            <ChevronRight size={14 * PixelRatio.getFontScale()} className="text-link" />
          </View>
        </Pressable>
      </View>
      <View className="flex-row justify-between items-center p-4">
        <View className="flex-row gap-2 items-center flex-1">
          {step?.id === "add-funds" ? (
            <ArrowDownToLine size={24 * PixelRatio.getFontScale()} className="text-link" />
          ) : (
            <IdCard size={24 * PixelRatio.getFontScale()} className="text-link" />
          )}
          <Text emphasized headline className="text-link" maxFontSizeMultiplier={1.3}>
            {step ? t(step.title, { chain: chain.name }) : ""}
          </Text>
        </View>
        <Pressable hitSlop={15} onPress={handleStepPress}>
          <View className="w-11 h-11 bg-accent rounded-xl justify-center items-center">
            {beginning ? (
              <Spinner className="text-accent-foreground" size="sm" />
            ) : (
              <ArrowRight size={24 * PixelRatio.getFontScale()} className="text-accent-foreground" />
            )}
          </View>
        </Pressable>
      </View>
    </AnimatedView>
  );
}
