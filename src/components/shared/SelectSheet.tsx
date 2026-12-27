import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FlashList } from "@shopify/flash-list";

import InfoSheet from "./InfoSheet";
import ModalSheet, { Inset } from "./ModalSheet";
import Row from "./Row";
import SearchInput from "./SearchInput";
import SheetHeader from "./SheetHeader";
import { Check } from "../../generated/icons/Check";
import searchText from "../../utils/searchText";

export default function SelectSheet({
  heightPercent,
  onChange,
  onClose,
  open,
  options,
  title,
  value,
}: {
  heightPercent?: number;
  onChange: (value: string) => void;
  onClose: () => void;
  open: boolean;
  options: Option[];
  title: string;
  value: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  if (!open && query) setQuery("");
  function renderOption({ disabled, icon, label, value: option }: Option) {
    return (
      <Row
        key={option}
        disabled={disabled}
        leading={icon}
        title={label}
        aria-selected={option === value}
        trailing={option === value ? <Check size={20} /> : null}
        onPress={() => {
          onChange(option);
          onClose();
        }}
      />
    );
  }
  if (!heightPercent) {
    return (
      <InfoSheet open={open} title={title} onClose={onClose}>
        <View className="-mx-5">{options.map((option) => renderOption(option))}</View>
      </InfoSheet>
    );
  }
  const search = searchText(query);
  return (
    <ModalSheet open={open} onClose={onClose} heightPercent={heightPercent} scrollsUnderInset>
      <SheetHeader title={title} onClose={onClose} />
      <View className="px-5 pb-3">
        <SearchInput aria-label={t("Search")} placeholder={t("Search")} value={query} onChangeText={setQuery} />
      </View>
      <View className="flex-1">
        <FlashList
          data={search ? options.filter(({ label }) => searchText(label).includes(search)) : options}
          extraData={value}
          renderItem={({ item }) => renderOption(item)}
          keyExtractor={({ value: key }) => key}
          maintainVisibleContentPosition={{ disabled: true }}
          ListFooterComponent={<Inset offset={16} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      </View>
    </ModalSheet>
  );
}

type Option = { disabled?: boolean; icon?: React.ReactNode; label: string; value: string };
