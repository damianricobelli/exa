import React, { useState } from "react";
import { useTranslation } from "react-i18next";

import { safeParse } from "valibot";

import {
  achReference,
  brlReference,
  eurReference,
  Field,
  gbpReference,
  mxnReference,
  wireReference,
} from "./recipient-form";
import InfoSheet from "../shared/info-sheet";
import Input from "../shared/input";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function ReferenceSheet({
  currency,
  onClose,
  onSave,
  open,
  rail,
  reference = "",
  saving,
}: {
  currency: Currency;
  onClose: () => void;
  onSave: (reference: string) => void;
  open: boolean;
  rail?: "ach" | "wire";
  reference?: string;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(open);
  const [value, setValue] = useState(reference);
  if (open !== shown) {
    setShown(open);
    if (open) setValue(reference);
  }
  const text = value.trim();
  const error = text || rail === "wire" ? referenceError(text, currency, rail) : undefined;
  return (
    <InfoSheet popover open={open} title={t("Reference")} onClose={onClose}>
      <Field label={t("The recipient sees it")} error={text ? error : undefined}>
        <Input
          aria-label={t("Reference")}
          autoCapitalize="sentences"
          className={rail === "wire" ? "h-auto min-h-24 py-4" : undefined}
          multiline={rail === "wire"}
          placeholder={t("Invoice, rent")}
          value={value}
          onChangeText={setValue}
        />
      </Field>
      {!(text && error) && (
        <Text footnote className="text-muted">
          {rail === "wire"
            ? t("Up to 4 lines of 35 characters")
            : t("Up to {{count}} characters", { count: limits[rail ?? currency] })}
        </Text>
      )}
      <Button
        disabled={!!error}
        loading={saving}
        onPress={() => {
          onSave(text);
        }}
      >
        <Button.Label>{t("Save")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}

export function referenceError(value: string, currency: Currency, rail?: "ach" | "wire") {
  const { issues } = safeParse(rail === "wire" ? wireReference : schemas[currency], value);
  return issues?.[0].message;
}

const limits = { ach: 10, BRL: 100, EUR: 140, GBP: 18, MXN: 40, USD: 10 };
const schemas = { BRL: brlReference, EUR: eurReference, GBP: gbpReference, MXN: mxnReference, USD: achReference };

type Currency = keyof typeof schemas;
