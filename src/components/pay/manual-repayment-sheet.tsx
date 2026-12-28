import React from "react";
import { useTranslation } from "react-i18next";

import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function ManualRepaymentSheet({
  onAccept,
  onClose,
  open,
  penaltyRate,
}: {
  onAccept: () => void;
  onClose: () => void;
  open: boolean;
  penaltyRate?: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <InfoSheet open={open} title={t("You pay the installments yourself")} onClose={onClose}>
      <Text subHeadline>
        {t("Each installment is due every 4 weeks and you pay it from the app. There's no automatic debit.")}
      </Text>
      <Text subHeadline>
        {t("If you're late, {{rate}} is added per day.", {
          rate: (penaltyRate ? Number(penaltyRate * 86_400n) / 1e18 : 0).toLocaleString(language, {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        })}
      </Text>
      <Button onPress={onAccept}>
        <Button.Label>{t("I understand, pay in installments")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
