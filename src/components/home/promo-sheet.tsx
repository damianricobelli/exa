import React from "react";
import { useTranslation } from "react-i18next";

import { presentArticle } from "../../utils/intercom";
import { getPromoMonths } from "../../utils/promo";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function PromoSheet({
  open,
  onClose,
  onActionPress,
}: {
  onActionPress: () => void;
  onClose: () => void;
  open: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { promoEnd, refund } = getPromoMonths(language);
  return (
    <InfoSheet queued open={open} title={t("Pay Later at 0% interest")} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {t(
          "Pay in 1, 2, or 3 installments at 0% interest on Exa Card purchases up to {{limit}}, through {{promoEnd}}. Interest is reimbursed in early {{refund}}.",
          { limit: usd(5000, language, 0), promoEnd, refund },
        )}
      </Text>
      <Button
        className="mt-2"
        onPress={() => {
          onClose();
          onActionPress();
        }}
      >
        <Button.Label>{t("Choose 0% installments")}</Button.Label>
      </Button>
      <Button
        variant="secondary"
        className="-mt-1"
        onPress={() => {
          presentArticle("14424639").catch(reportError);
        }}
      >
        <Button.Label>{t("Learn more about the promo")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
