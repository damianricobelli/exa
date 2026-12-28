import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { ArrowDownToLine } from "../../generated/icons/arrow-down-to-line";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { CreditCard } from "../../generated/icons/credit-card";
import { History } from "../../generated/icons/history";
import useDesktop from "../../utils/use-desktop";
import Lead, { Points } from "../desktop/lead";
import EmptyState from "../shared/empty-state";
import Button from "../shared/styled-button";

export default function Empty() {
  const { t } = useTranslation();
  const router = useRouter();
  const deposit = (
    <Button
      onPress={() => {
        router.navigate("/add-funds");
      }}
    >
      <Button.Label>{t("Deposit")}</Button.Label>
    </Button>
  );
  if (useDesktop()) {
    return (
      <Lead
        title={t("No activity yet")}
        description={t("Make your first deposit and follow every movement from here.")}
        aside={
          <Points
            items={[
              {
                icon: CreditCard,
                title: t("Purchases"),
                description: t("Where you bought, how much and in how many installments."),
              },
              { icon: ArrowUpRight, title: t("Sends"), description: t("Who you sent to and what it cost.") },
              { icon: ArrowDownToLine, title: t("Deposits"), description: t("What came in and where it came from.") },
            ]}
          />
        }
      >
        {deposit}
      </Lead>
    );
  }
  return (
    <EmptyState
      icon={History}
      title={t("No activity yet")}
      description={t("Your purchases, sends and deposits will show up here.")}
    >
      {deposit}
    </EmptyState>
  );
}
