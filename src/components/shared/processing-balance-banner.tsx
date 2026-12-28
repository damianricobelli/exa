import React from "react";
import { useTranslation } from "react-i18next";

import { useQuery } from "@tanstack/react-query";

import InfoAlert from "./info-alert";
import { Hourglass } from "../../generated/icons/hourglass";
import { useProcessingBalance } from "../../utils/is-processing";
import usd from "../../utils/usd";

export default function ProcessingBalanceBanner() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const processingBalance = useProcessingBalance(country === "US");
  if (country !== "US" || !processingBalance) return null;
  return (
    <InfoAlert
      icon={Hourglass}
      title={t("Processing balance {{amount}}", { amount: usd(processingBalance, language) })}
    />
  );
}
