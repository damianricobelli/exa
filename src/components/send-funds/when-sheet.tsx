import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Check } from "../../generated/icons/check";
import { dayLabel, days, type When } from "../../utils/schedules";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Segments from "../shared/segments";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function WhenSheet({
  onChange,
  onClose,
  open,
  when,
}: {
  onChange: (when: null | When) => void;
  onClose: () => void;
  open: boolean;
  when?: When;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [shown, setShown] = useState(open);
  const [day, setDay] = useState(when?.nextAt);
  const [frequency, setFrequency] = useState<"monthly" | "once" | "weekly">(when?.frequency ?? "once");
  if (open !== shown) {
    setShown(open);
    if (open) {
      setDay(when?.nextAt);
      setFrequency(when?.frequency ?? "once");
    }
  }
  const options = [undefined, ...new Set([...days(), ...(when ? [when.nextAt] : [])])];
  return (
    <InfoSheet popover open={open} title={t("When to send")} onClose={onClose}>
      <View className="-mx-5">
        {options.map((option) => (
          <Row
            key={option ?? "now"}
            title={option ? dayLabel(option, t, language) : t("Now")}
            aria-selected={option === day}
            trailing={option === day ? <Check size={20} /> : null}
            onPress={() => {
              setDay(option);
              if (!option) setFrequency("once");
            }}
          />
        ))}
      </View>
      {day && (
        <>
          <Segments
            items={[
              { key: "once", label: t("Once") },
              { key: "weekly", label: t("Weekly") },
              { key: "monthly", label: t("Monthly") },
            ]}
            value={frequency}
            onChange={setFrequency}
          />
          <Text footnote className="text-muted">
            {t("We'll remind you that day to confirm it with your passkey. It uses the rate at that moment.")}
          </Text>
        </>
      )}
      <Button
        onPress={() => {
          onChange(day ? { nextAt: day, frequency: frequency === "once" ? null : frequency } : null);
          onClose();
        }}
      >
        <Button.Label>{t("Done")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
