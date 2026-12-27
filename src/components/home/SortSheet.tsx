import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Check } from "../../generated/icons/Check";
import Chip from "../shared/Chip";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type { Sort } from "./Portfolio";

export default function SortSheet({
  chains,
  network,
  onClose,
  onNetwork,
  onSort,
  open,
  sort,
}: {
  chains: { id: number; name: string }[];
  network?: number;
  onClose: () => void;
  onNetwork: (network?: number) => void;
  onSort: (sort: Sort) => void;
  open: boolean;
  sort: Sort;
}) {
  const { t } = useTranslation();
  const orders = [
    { key: "value", label: t("Highest balance") },
    { key: "name", label: t("Name") },
    { key: "yield", label: t("Yield") },
  ] as const;
  return (
    <InfoSheet open={open} title={t("Sort and filter")} onClose={onClose}>
      <View>
        <Text headline emphasized role="heading">
          {t("Order")}
        </Text>
        <View className="-mx-5">
          {orders.map(({ key, label }) => (
            <Row
              key={key}
              title={label}
              aria-selected={sort === key}
              trailing={sort === key ? <Check size={20} /> : null}
              onPress={() => {
                onSort(key);
              }}
            />
          ))}
        </View>
      </View>
      <View className="gap-2">
        <Text headline emphasized role="heading">
          {t("Network")}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            label={t("All")}
            selected={network === undefined}
            onPress={() => {
              onNetwork();
            }}
          />
          {chains.map(({ id, name }) => (
            <Chip
              key={id}
              label={name}
              selected={network === id}
              onPress={() => {
                onNetwork(id);
              }}
            />
          ))}
        </View>
      </View>
      <Button onPress={onClose}>
        <Button.Label>{t("See assets")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
