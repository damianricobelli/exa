import React from "react";
import { useTranslation } from "react-i18next";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";

import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { IdCard } from "../../generated/icons/IdCard";
import errorToast from "../../utils/errorToast";
import reportError from "../../utils/reportError";
import useOnboardingSteps from "../../utils/useOnboardingSteps";
import AnimatedView from "../shared/AnimatedView";
import Row from "../shared/Row";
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

  if (!step) return null;
  return (
    <AnimatedView entering={FadeIn} exiting={FadeOut} layout={LinearTransition}>
      <Row
        className="bg-surface active:opacity-70"
        icon={step.id === "add-funds" ? ArrowDownToLine : IdCard}
        title={t(step.title, { chain: chain.name })}
        subtitle={t("Next step to use your account")}
        loading={beginning}
        trailing={beginning ? <Spinner className="text-muted" /> : undefined}
        onPress={handleStepPress}
      />
    </AnimatedView>
  );
}
