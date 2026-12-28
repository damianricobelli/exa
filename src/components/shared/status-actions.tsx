import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import ShareButton from "./share-button";
import Button from "./styled-button";
import formatMoment from "../../utils/format-moment";
import { present } from "../../utils/intercom";
import reportError from "../../utils/report-error";

export default function StatusActions({
  onClose,
  receipt,
  support = false,
}: {
  onClose: () => void;
  receipt?: string;
  support?: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [now] = useState(Date.now);
  return (
    <>
      {!!receipt && (
        <ShareButton
          label={t("Share receipt")}
          message={[t("Exa receipt"), receipt, formatMoment(now, language, "numeric")].join("\n")}
        />
      )}
      {support && (
        <Button
          onPress={() => {
            present().catch(reportError);
          }}
        >
          <Button.Label>{t("Talk to support")}</Button.Label>
        </Button>
      )}
      <Button variant={receipt ? "primary" : "secondary"} onPress={onClose}>
        <Button.Label>{t("Back to home")}</Button.Label>
      </Button>
    </>
  );
}
