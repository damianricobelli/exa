import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FlashList } from "@shopify/flash-list";

import ModalSheet, { Inset } from "./modal-sheet";
import Options from "./options";
import Row from "./row";
import SearchInput from "./search-input";
import SheetHeader from "./sheet-header";
import Text from "./text";
import { Check } from "../../generated/icons/check";
import searchText from "../../utils/search-text";
import useDesktop from "../../utils/use-desktop";

export default function SelectSheet({
  heightPercent,
  note,
  onChange,
  onClose,
  open,
  options,
  placeholder,
  title,
  value,
}: {
  heightPercent?: number;
  note?: string;
  onChange: (value: string) => void;
  onClose: () => void;
  open: boolean;
  options: Option[];
  placeholder?: string;
  title: string;
  value: string;
}) {
  const { t } = useTranslation();
  const desktop = useDesktop();
  const [query, setQuery] = useState("");
  const search = searchText(useDeferredValue(query));
  if (!open && query) setQuery("");
  function renderOption({ amount, detail, disabled, icon, label, value: option }: Option) {
    return (
      <Row
        key={option}
        disabled={disabled}
        leading={icon}
        title={label}
        subtitle={detail}
        value={amount}
        sensitive
        aria-selected={option === value}
        trailing={option === value && amount === undefined ? <Check size={20} /> : null}
        onPress={() => {
          onChange(option);
          onClose();
        }}
      />
    );
  }
  if (!heightPercent || (desktop && options.length <= 7)) {
    return (
      <Options
        open={open}
        title={title}
        note={note}
        value={value}
        items={options.map(({ icon, value: key, ...option }) => ({
          ...option,
          key,
          leading: icon,
          onPress: () => {
            onChange(key);
          },
        }))}
        onClose={onClose}
      />
    );
  }
  return (
    <ModalSheet open={open} onClose={onClose} heightPercent={heightPercent} scrollsUnderInset>
      <SheetHeader title={title} onClose={onClose} />
      <View className="px-5 pb-3">
        <SearchInput
          aria-label={placeholder ?? t("Search")}
          placeholder={placeholder ?? t("Search")}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <View className="flex-1">
        <FlashList
          data={
            search
              ? options.filter(({ detail = "", label }) => searchText(`${label} ${detail}`).includes(search))
              : options
          }
          extraData={value}
          renderItem={({ item }) => renderOption(item)}
          keyExtractor={({ value: key }) => key}
          maintainVisibleContentPosition={{ disabled: true }}
          ListFooterComponent={
            <>
              {!!note && (
                <Text footnote className="px-5 pt-2 text-muted">
                  {note}
                </Text>
              )}
              <Inset offset={16} />
            </>
          }
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      </View>
    </ModalSheet>
  );
}

type Option = {
  amount?: string;
  detail?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
  label: string;
  value: string;
};
