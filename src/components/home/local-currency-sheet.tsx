import React from "react";
import { useTranslation } from "react-i18next";

import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function LocalCurrencySheet({ open, onClose }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  return (
    <InfoSheet queued open={open} title={t("Always pay in local currency")} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {t(
          "When a terminal asks whether to pay in dollars or in local currency, choose local currency. Paying in dollars lets the merchant’s bank set its own exchange rate, which can cost up to 18% more.",
        )}
      </Text>
      <Button className="mt-2" onPress={onClose}>
        <Button.Label>{t("Got it")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
