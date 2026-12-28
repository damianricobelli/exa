import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { Check } from "../../generated/icons/check";
import cn from "../../utils/cn";
import Row from "../shared/row";
import Section from "../shared/section";
import Text from "../shared/text";

import type { KYCState } from "../../utils/use-kyc";

export default function GettingStarted({ funded, kyc }: { funded: boolean; kyc: KYCState }) {
  const router = useRouter();
  const { t } = useTranslation();
  const verified = kyc === "approved";
  const steps = [
    {
      done: verified,
      enabled: !verified,
      onPress: () => {
        router.navigate("/identity");
      },
      subtitle:
        kyc === "review"
          ? t("We're reviewing it. We'll let you know.")
          : kyc === "failed"
            ? t("We couldn't verify it. See what to do.")
            : t("With your ID and a selfie. You have to be 18 or older."),
      title: t("Verify your identity"),
    },
    {
      done: funded,
      enabled: !funded && (verified || kyc === "review"),
      onPress: () => {
        router.navigate("/add-funds");
      },
      subtitle: t("From a bank or a wallet."),
      title: t("Add money"),
    },
    {
      done: false,
      enabled: verified && funded,
      onPress: () => {
        router.navigate({ pathname: "/card", params: { activate: "true" } });
      },
      subtitle: t("It's virtual and has no cost."),
      title: t("Activate your card"),
    },
  ];
  return (
    <View className="web:desktop:mx-5 web:desktop:rounded-panel web:desktop:bg-surface">
      <Section title={t("Start using Exa")} className="web:desktop:pane-scope web:desktop:pt-4.5 web:desktop:pb-1.5">
        {steps.map(({ done, enabled, onPress, subtitle, title }, index) => (
          <Row
            key={title}
            disabled={!enabled}
            leading={
              <View
                className={cn("size-10 items-center justify-center rounded-full", done ? "bg-accent" : "bg-surface")}
              >
                {done ? (
                  <Check size={20} className="text-accent-foreground" />
                ) : (
                  <Text subHeadline className="tabular-nums">
                    {index + 1}
                  </Text>
                )}
              </View>
            }
            title={title}
            subtitle={enabled ? subtitle : undefined}
            trailing={enabled ? undefined : null}
            onPress={onPress}
          />
        ))}
      </Section>
    </View>
  );
}
