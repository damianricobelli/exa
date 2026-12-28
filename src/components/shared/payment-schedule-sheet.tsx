import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams } from "expo-router";

import { parse } from "valibot";

import { MATURITY_INTERVAL } from "@exactly/lib";

import InfoSheet from "./info-sheet";
import Term from "./term";
import Text from "./text";
import formatDate from "../../utils/format-date";
import Loan from "../../utils/loan";
import usd from "../../utils/usd";
import useAsset from "../../utils/use-asset";

export default function PaymentScheduleSheet({
  open,
  onClose,
  installmentsAmount,
}: {
  installmentsAmount: bigint;
  onClose: () => void;
  open: boolean;
}) {
  const { market: loanMarket, installments, maturity } = parse(Loan, useLocalSearchParams());
  const { market } = useAsset(loanMarket);
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const amount = market ? Number(installmentsAmount) / 10 ** market.decimals : 0;
  const symbol = market?.symbol.slice(3) === "WETH" ? "ETH" : market?.symbol.slice(3);
  return (
    <InfoSheet open={open} title={t("Payment schedule")} onClose={onClose}>
      <View>
        {maturity !== undefined &&
          Array.from({ length: installments ?? 0 }, (_, index) => {
            const due = Number(maturity) + index * MATURITY_INTERVAL;
            return (
              <Term
                key={due}
                label={formatDate(due * 1000, language, { month: "long", day: "numeric" })}
                value={
                  symbol === "USDC"
                    ? usd(amount, language)
                    : `${amount.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol ?? ""}`
                }
              />
            );
          })}
      </View>
      <Text footnote className="text-muted">
        {t("One installment is due every 28 days, so the date moves a little each month.")}
      </Text>
    </InfoSheet>
  );
}
