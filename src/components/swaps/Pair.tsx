import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { formatUnits } from "viem";

import { ArrowDownUp } from "../../generated/icons/ArrowDownUp";
import { ChevronDown } from "../../generated/icons/ChevronDown";
import cn from "../../utils/cn";
import { display } from "../../utils/precision";
import separatorOf from "../../utils/separatorOf";
import AssetLogo from "../shared/AssetLogo";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

import type { Token } from "@lifi/sdk";

export default function Pair({
  invalid,
  onFlip,
  onSelect,
  pay,
  receive,
}: {
  invalid: boolean;
  onFlip?: () => void;
  onSelect: (side: "from" | "to") => void;
  pay: { balance: bigint; input: string; token?: Token; usd?: number };
  receive: { amount: bigint; balance: bigint; loading: boolean; token?: Token; usd?: number };
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [integer, fraction] = pay.input.split(".");
  return (
    <View className="gap-1">
      <Side
        label={t("You pay")}
        token={pay.token}
        balance={pay.balance}
        usd={pay.usd}
        danger={invalid}
        empty={!pay.input}
        value={`${BigInt(integer ?? 0).toLocaleString(language)}${fraction === undefined ? "" : `${separatorOf(language)}${fraction}`}`}
        onSelect={() => {
          onSelect("from");
        }}
      />
      <View className="z-1 h-0 items-center justify-center">
        <Pressable
          role="button"
          aria-label={t("Switch tokens")}
          disabled={!onFlip}
          hitSlop={8}
          className="size-11 items-center justify-center rounded-full border-4 border-background bg-surface-secondary active:opacity-70"
          onPress={onFlip}
        >
          <ArrowDownUp size={18} className={onFlip ? "text-foreground" : "text-subtle"} />
        </Pressable>
      </View>
      <Side
        label={t("You receive")}
        token={receive.token}
        balance={receive.balance}
        usd={receive.usd}
        empty={receive.amount === 0n}
        loading={receive.loading}
        value={receive.token ? display(receive.amount, receive.token.decimals, language) : "0"}
        onSelect={() => {
          onSelect("to");
        }}
      />
    </View>
  );
}

function Side({
  balance,
  danger = false,
  empty,
  label,
  loading = false,
  onSelect,
  token,
  usd = 0,
  value,
}: {
  balance: bigint;
  danger?: boolean;
  empty: boolean;
  label: string;
  loading?: boolean;
  onSelect: () => void;
  token?: Token;
  usd?: number;
  value: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View role="group" aria-label={label} className="gap-2 rounded-3xl bg-surface p-4">
      <Text footnote className="text-muted">
        {label}
      </Text>
      <View className="h-11 flex-row items-center justify-between gap-3">
        <View className="flex-1 justify-center">
          {loading ? (
            <Skeleton height={28} width={120} />
          ) : (
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1}
              className={cn("tabular-nums", danger ? "text-danger" : empty ? "text-subtle" : "text-foreground")}
              style={{ fontSize: Math.max(18, Math.min(34, Math.floor(300 / value.length))), lineHeight: 44 }}
            >
              {value}
            </Text>
          )}
        </View>
        {token ? (
          <Pressable
            role="button"
            aria-label={t("Select token")}
            className="h-11 flex-row items-center gap-2 rounded-full bg-background pr-3 pl-2 active:opacity-70"
            onPress={onSelect}
          >
            <AssetLogo
              symbol={token.symbol}
              uri={token.logoURI}
              chainId={token.chainId}
              width={28}
              height={28}
              network
            />
            <Text subHeadline emphasized numberOfLines={1}>
              {token.symbol}
            </Text>
            <ChevronDown size={16} className="text-muted" />
          </Pressable>
        ) : (
          <Skeleton height={44} width={108} radius="round" />
        )}
      </View>
      <View className="flex-row justify-between gap-3">
        <Text footnote className="text-muted tabular-nums">
          {`$${usd.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        </Text>
        <Text footnote sensitive className="shrink text-muted tabular-nums" numberOfLines={1}>
          {token
            ? t("Balance: {{value}}", {
                value: `${Number(formatUnits(balance, token.decimals)).toLocaleString(language, { maximumSignificantDigits: 6 })} ${token.symbol}`,
              })
            : " "}
        </Text>
      </View>
    </View>
  );
}
