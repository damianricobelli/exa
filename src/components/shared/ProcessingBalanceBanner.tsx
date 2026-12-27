import React from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import InfoAlert from "./InfoAlert";
import { Hourglass } from "../../generated/icons/Hourglass";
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
    <InfoAlert
      icon={Hourglass}
      title={t("Processing balance {{amount}}", { amount: usd(processingBalance, language) })}
    />
  );
}
