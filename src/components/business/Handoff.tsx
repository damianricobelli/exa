import React from "react";
import { useTranslation } from "react-i18next";

import Article from "./Article";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Handoff({
  kyb,
  open,
  onClose,
  onContinue,
}: {
  kyb?: boolean;
  onClose: () => void;
  onContinue: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Continue verification")} onClose={onClose}>
      <Text subHeadline className="text-muted">
        {t("We'll open a new tab to finish your verification. Come back here when you're done.")}
      </Text>
      {kyb && <Article id="18925751" label={t("What you need")} />}
      <Button className="mt-2" onPress={onContinue}>
        <Button.Label>{t("Open verification")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
