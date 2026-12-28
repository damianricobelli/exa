import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Check } from "../../generated/icons/check";
import Chip from "../shared/chip";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { Sort } from "./portfolio";

export default function SortSheet({
  chains,
  network,
  onClose,
  onNetwork,
  onSort,
  open,
  orders,
  sort,
}: {
  chains: { id: number; name: string }[];
  network?: number;
  onClose: () => void;
  onNetwork: (network?: number) => void;
  onSort: (sort: Sort) => void;
  open: boolean;
  orders: Record<Sort, string>;
  sort: Sort;
}) {
  const { t } = useTranslation();
  return (
    <InfoSheet open={open} title={t("Sort and filter")} onClose={onClose}>
      <View>
        <Text headline emphasized role="heading">
          {t("Order")}
        </Text>
        <View className="-mx-5">
          {(Object.keys(orders) as Sort[]).map((key) => (
            <Row
              key={key}
              title={orders[key]}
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
            label={t("All", { context: "network" })}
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
