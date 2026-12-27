import React from "react";
import { useTranslation } from "react-i18next";
import { FadeIn, FadeOut } from "react-native-reanimated";

import { useQuery } from "@tanstack/react-query";

import AnimatedView from "./AnimatedView";
import Text from "./Text";
import { selectBalance } from "../../utils/isProcessing";
import usd from "../../utils/usd";

import type { ActivityItem } from "../../utils/queryClient";

export default function ProcessingBalanceBanner() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const { data: processingBalance } = useQuery<ActivityItem[], Error, number>({
    queryKey: ["activity"],
    enabled: country === "US",
    select: selectBalance,
  });
  if (country !== "US" || !processingBalance) return null;
  return (
    <AnimatedView
      entering={FadeIn}
      exiting={FadeOut}
      className="bg-warning-soft flex flex-row justify-between py-2 px-5"
    >
      <Text emphasized footnote className="text-warning-soft-foreground">
        {t("Processing balance → {{amount}}", {
          amount: usd(processingBalance, language),
        })}
      </Text>
    </AnimatedView>
  );
}
