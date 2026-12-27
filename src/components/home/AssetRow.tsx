import React, { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { alchemyChains } from "@exactly/common/generated/chain";

import { Clock } from "../../generated/icons/Clock";
import { Info } from "../../generated/icons/Info";
import cn from "../../utils/cn";
import AssetLogo from "../shared/AssetLogo";
import Spinner from "../shared/Spinner";
import Text from "../shared/Text";

export default function AssetRow({
  balance,
  chainId,
  children,
  disabled = false,
  name,
  onPress,
  pending = false,
  setup = false,
  symbol,
  uri,
  value,
}: {
  balance: string;
  chainId: number;
  children: ReactNode;
  disabled?: boolean;
  name: string;
  onPress: () => void;
  pending?: boolean;
  setup?: boolean;
  symbol: string;
  uri?: string;
  value: number;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const opacity = disabled ? 0.5 : 1;
  return (
    <Pressable
      className={cn("flex-row items-center gap-3", pending ? "opacity-70" : "active:opacity-70")}
      role="button"
      aria-busy={pending}
      onPress={pending ? undefined : onPress}
    >
      <View style={{ opacity }} role="img" aria-label={alchemyChains.get(chainId)?.name}>
        <AssetLogo network chainId={chainId} symbol={symbol} uri={uri} width={40} height={40} />
      </View>
      <View className="gap-1 flex-1" style={{ opacity }}>
        <Text callout numberOfLines={1}>
          {name}
        </Text>
        <Text sensitive footnote className="text-muted" numberOfLines={1}>
          {balance}
        </Text>
      </View>
      <View className="gap-1 items-end" style={{ opacity }}>
        <Text sensitive emphasized title3 className="text-right">
          {`$${value.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        </Text>
        {children}
      </View>
      {pending ? (
        <Spinner size="sm" className="text-accent-soft-foreground" />
      ) : setup ? (
        <View role="img" aria-label={t("Account setup in progress")}>
          <Clock size={16} className="text-accent-soft-foreground" />
        </View>
      ) : disabled ? (
        <View role="img" aria-label={t("Not available")}>
          <Info size={16} className="text-accent-soft-foreground" />
        </View>
      ) : null}
    </Pressable>
  );
}
