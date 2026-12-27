import React, { Fragment, useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { FlashList } from "@shopify/flash-list";

import ModalSheet, { Inset, ScrollView } from "./ModalSheet";
import SearchInput from "./SearchInput";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import { Search } from "../../generated/icons/Search";
import cn from "../../utils/cn";

export default function SelectSheet(properties: ComponentProps<typeof OptionList>) {
  return (
    <ModalSheet
      open={properties.open}
      onClose={properties.onClose}
      heightPercent={properties.heightPercent}
      scrollsUnderInset
    >
      <OptionList {...properties} />
    </ModalSheet>
  );
}

function OptionList({
  open,
  onClose,
  title,
  options,
  value,
  onChange,
  heightPercent,
  searchable,
}: {
  heightPercent?: number;
  onChange: (value: string) => void;
  onClose: () => void;
  open: boolean;
  options: Option[];
  searchable?: boolean;
  title: string;
  value: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  if (!open && query) setQuery("");
  const filtered =
    searchable && query.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
      : options;
  function renderOption(option: Option) {
    return (
      <Pressable
        className={cn(
          "flex-row py-4 px-2 rounded-xl justify-between items-center",
          option.value === value ? "bg-accent-soft" : "bg-transparent",
          option.disabled ? "opacity-50" : "active:opacity-70",
        )}
        aria-disabled={option.disabled}
        onPress={
          option.disabled
            ? undefined
            : () => {
                onChange(option.value);
                onClose();
              }
        }
      >
        <View className="flex-row items-center gap-2">
          {option.icon}
          <Text emphasized headline>
            {option.label}
          </Text>
        </View>
        {option.value === value && <Check size={20} className="text-link" />}
      </Pressable>
    );
  }
  return (
    <View className={cn("gap-2 bg-background pt-6 px-4", heightPercent && "flex-1")}>
      <View className="gap-6">
        <Text emphasized headline className="text-center">
          {title}
        </Text>
        {searchable && (
          <View className="flex-row items-center gap-1 pl-3 border border-border rounded-xl overflow-hidden">
            <Search size={20} className="text-subtle" />
            <SearchInput
              className="flex-1 border-0"
              placeholder={t("Search")}

              value={query}
              onChangeText={setQuery}
            />
          </View>
        )}
      </View>
      {heightPercent ? (
        <View className="flex-1">
          <FlashList
            data={filtered}
            renderItem={({ item }) => renderOption(item)}
            keyExtractor={({ value: key }) => key}
            ItemSeparatorComponent={Separator}
            maintainVisibleContentPosition={{ disabled: true }}
            ListFooterComponent={<Inset offset={16} />}
            {...scrollProperties}
          />
        </View>
      ) : (
        <ScrollView className="flex-1" {...scrollProperties} keyboardDismissMode={searchable ? "on-drag" : "none"}>
          <View className="gap-1">
            {filtered.map((option) => (
              <Fragment key={option.value}>{renderOption(option)}</Fragment>
            ))}
          </View>
          <Inset offset={16} />
        </ScrollView>
      )}
    </View>
  );
}

type Option = { disabled?: boolean; icon?: React.ReactNode; label: string; value: string };

const scrollProperties = {
  showsVerticalScrollIndicator: false,
  keyboardShouldPersistTaps: "handled",
  keyboardDismissMode: "on-drag",
} as const;

function Separator() {
  return <View className="h-1" />;
}
