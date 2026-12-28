import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { History } from "../../generated/icons/history";
import EmptyState from "../shared/empty-state";
import Button from "../shared/styled-button";

export default function Empty() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <EmptyState
      icon={History}
      title={t("No activity yet")}
      description={t("Your purchases, sends and deposits will show up here.")}
    >
      <Button
        className="mt-1 min-w-50"
        onPress={() => {
          router.navigate("/add-funds");
        }}
      >
        <Button.Label>{t("Deposit")}</Button.Label>
      </Button>
    </EmptyState>
  );
}
