import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import Chip from "../shared/Chip";
import SearchInput from "../shared/SearchInput";

import type { Filter } from "../../utils/activityFilter";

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
    <View className="gap-3 pb-2">
      <View className="px-4">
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
        contentContainerClassName="gap-2 px-4"
      >
        {(
          [
            { key: "all", label: t("All") },
            { key: "purchases", label: t("Purchases") },
            { key: "received", label: t("Received") },
            { key: "sent", label: t("Sent") },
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
