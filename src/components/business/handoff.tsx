import React from "react";
import { useTranslation } from "react-i18next";

import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Handoff({
  open,
  onClose,
  onContinue,
}: {
  onClose: () => void;
  onContinue: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Continue verification")} onClose={onClose}>
      <Text subHeadline>{t("We'll open a new tab to finish your verification. Come back here when you're done.")}</Text>
      <Button onPress={onContinue}>
        <Button.Label>{t("Open verification")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
