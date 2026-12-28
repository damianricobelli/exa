import React from "react";
import { useTranslation } from "react-i18next";

import Row from "./row";
import { CalendarCheck } from "../../generated/icons/calendar-check";
import formatDate from "../../utils/format-date";
import usd from "../../utils/usd";

import type useDebts from "../../utils/use-debts";

export default function InstallmentRow({
  debt: { decimals, maturity, overdue, owed },
  named = false,
  onPress,
  processing = false,
}: {
  debt: ReturnType<typeof useDebts>["debts"][number];
  named?: boolean;
  onPress: () => void;
  processing?: boolean;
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
      subtitle={processing ? t("Payment on its way") : undefined}
      sensitive
      value={usd(Number(owed) / 10 ** decimals, language)}
      onPress={onPress}
    />
  );
}
