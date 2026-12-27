import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { selectionAsync } from "expo-haptics";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import reportError from "../../utils/reportError";
import Button from "../shared/StyledButton";

export default function PaymentRow({ maturity, onSelect }: { maturity: number; onSelect: (maturity: number) => void }) {
  const {
    i18n: { language },
  } = useTranslation();
  const label = useMemo(
    () => new Date(maturity * 1000).toLocaleDateString(language, { year: "numeric", month: "long", day: "numeric" }),
    [language, maturity],
  );
  return (
    <Button
      variant="ghost"
      aria-label={label}
      onPress={() => {
        selectionAsync().catch(reportError);
        onSelect(maturity);
      }}
    >
      <Button.Label className="font-normal text-foreground">{label}</Button.Label>
    </Button>
  );
}
