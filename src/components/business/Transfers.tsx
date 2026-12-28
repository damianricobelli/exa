import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import useSetupSteps from "./useSetupSteps";
import { Landmark } from "../../generated/icons/Landmark";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";

export default function Transfers({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const { t } = useTranslation();
  const steps = useSetupSteps();
  const transfers = steps.find(({ id }) => id === "transfers");
  const profile = steps.find(({ id }) => id === "profile");
  const pending = transfers?.locked ? profile : transfers;
  if (!pending || pending.step === "completed") return null;
  if (pending.step === undefined) return <RowSkeleton trailing={false} />;
  return (
    <Row
      icon={Landmark}
      title={transfers?.title ?? pending.title}
      subtitle={
        pending === profile && pending.step === "review"
          ? t("First we have to finish reviewing your company.")
          : pending.subtitle
      }
      onPress={() => {
        onNavigate?.();
        router.navigate("/business");
      }}
    />
  );
}
