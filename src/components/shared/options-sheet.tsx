import React from "react";
import { View } from "react-native";

import InfoSheet from "./info-sheet";
import Row from "./row";
import Text from "./text";
import { Check } from "../../generated/icons/check";

import type icon from "./icon";

export default function OptionsSheet({
  items,
  note,
  onClose,
  open,
  title,
  value,
}: {
  items: Option[];
  note?: string;
  onClose: () => void;
  open: boolean;
  title: string;
  value?: string;
}) {
  return (
    <InfoSheet open={open} title={title} onClose={onClose}>
      <View className="-mx-5">
        {items.map(({ amount, danger, detail, disabled, icon, key, label, leading, onPress }) => (
          <Row
            key={key}
            disabled={disabled}
            icon={icon}
            leading={leading}
            title={label}
            titleClassName={danger ? "text-danger" : undefined}
            subtitle={detail}
            value={amount}
            sensitive
            aria-selected={value === undefined ? undefined : key === value}
            trailing={key === value && amount === undefined ? <Check size={20} /> : null}
            onPress={() => {
              onClose();
              onPress();
            }}
          />
        ))}
      </View>
      {!!note && (
        <Text footnote className="text-muted">
          {note}
        </Text>
      )}
    </InfoSheet>
  );
}

export type Option = {
  amount?: string;
  danger?: boolean;
  detail?: string;
  disabled?: boolean;
  icon?: ReturnType<typeof icon>;
  key: string;
  label: string;
  leading?: React.ReactNode;
  onPress: () => void;
};
