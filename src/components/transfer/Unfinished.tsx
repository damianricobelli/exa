import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Clock } from "../../generated/icons/Clock";
import { formatFiat, useOpenOfframp } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import queryClient from "../../utils/queryClient";
import Row from "../shared/Row";

export default function Unfinished() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const unfinished = useOpenOfframp();
  if (!unfinished) return null;
  return (
    <Row
      icon={Clock}
      title={t("Finish sending {{amount}}", {
        amount: formatFiat(parseAmount(unfinished.amount), language, unfinished.currency),
      })}
      subtitle={t("to {{name}}", { name: unfinished.name })}
      onPress={() => {
        queryClient.setQueryData(["offramp", "destination"], unfinished.destination);
        router.push({
          pathname: "/send-funds/offramp-review",
          params: { currency: unfinished.currency, amount: unfinished.amount },
        });
      }}
    />
  );
}
