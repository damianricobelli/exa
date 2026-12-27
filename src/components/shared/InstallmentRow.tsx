import React from "react";
import { useTranslation } from "react-i18next";

import Row from "./Row";
import { CalendarCheck } from "../../generated/icons/CalendarCheck";
import formatDate from "../../utils/formatDate";
import usd from "../../utils/usd";

import type useDebts from "../../utils/useDebts";

export default function InstallmentRow({
  debt: { decimals, maturity, overdue, owed },
  named = false,
  onPress,
}: {
  debt: ReturnType<typeof useDebts>["debts"][number];
  named?: boolean;
  onPress: () => void;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const date = formatDate(Number(maturity) * 1000, language, { month: "long", day: "numeric" });
  return (
    <Row
      icon={CalendarCheck}
      title={
        overdue
          ? named
            ? t("Overdue installment")
            : t("Overdue since {{date}}", { date })
          : named
            ? t("Installment due {{date}}", { date })
            : date
      }
      sensitive
      value={usd(Number(owed) / 10 ** decimals, language)}
      onPress={onPress}
    />
  );
}
