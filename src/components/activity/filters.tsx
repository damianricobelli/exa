import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import Chip from "../shared/chip";
import SearchInput from "../shared/search-input";

import type { Filter } from "../../utils/activity-filter";

export default function Filters({
  filter,
  onFilter,
  onSearch,
  search,
}: {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  onSearch: (search: string) => void;
  search: string;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-4.5 pb-3">
      <View className="px-5">
        <SearchInput
          aria-label={t("Search activity")}
          placeholder={t("Search activity")}
          value={search}
          onChangeText={onSearch}
        />
      </View>
      <ScrollView
        horizontal
        role="tablist"
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-2 px-5"
      >
        {(
          [
            { key: "all", label: t("All") },
            { key: "purchases", label: t("Purchases") },
            { key: "sent", label: t("Sent", { context: "filter" }) },
            { key: "received", label: t("Received", { context: "filter" }) },
            { key: "conversions", label: t("Conversions") },
            { key: "payments", label: t("Payments") },
          ] satisfies { key: Filter; label: string }[]
        ).map(({ key, label }) => (
          <Chip
            key={key}
            role="tab"
            label={label}
            selected={filter === key}
            onPress={() => {
              onFilter(key);
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}
