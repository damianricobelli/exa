import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import SpendingLimit from "./spending-limit";
import useBack from "../../utils/use-back";
import useCardLimit from "../../utils/use-card-limit";
import Header from "../shared/header";
import InfoAlert from "../shared/info-alert";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { CardDetails } from "../../utils/server";

export default function SpendingLimits() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { data: card, isPending } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const { increase, limit, pending, period, processing, spent } = useCardLimit(card, !!card);
  if (!card && !isPending) return <Redirect href="/card" />;
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Card limits")}
        onBack={() => {
          back(() => {
            router.replace("/card");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="gap-6 pt-4 pb-4">
        <SpendingLimit title={period.title} limit={limit} spent={spent} />
        <View className="gap-4 px-5">
          {processing ? (
            <InfoAlert
              title={t("Your limit increase request is under review. We'll let you know once it's been processed.")}
            />
          ) : (
            <>
              <Text footnote className="text-muted">
                {t("If you need to spend more, ask for an increase. The support team reviews it.")}
              </Text>
              <Button
                variant="secondary"
                className="web:desktop:self-start"
                disabled={pending}
                loading={pending}
                onPress={increase}
              >
                <Button.Label>{t("Request an increase")}</Button.Label>
              </Button>
            </>
          )}
        </View>
      </ScrollView>
    </SafeView>
  );
}
