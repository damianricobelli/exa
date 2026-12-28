import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";

import { ArrowUpDown } from "../../generated/icons/arrow-up-down";
import { ChevronDown } from "../../generated/icons/chevron-down";
import cn from "../../utils/cn";
import groupDigits from "../../utils/group-digits";
import { display } from "../../utils/precision";
import separatorOf from "../../utils/separator-of";
import AssetLogo from "../shared/asset-logo";
import Caret from "../shared/caret";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";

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
  pay: { input: string; token?: Token };
  receive: { amount: bigint; loading: boolean; token?: Token };
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [integer, fraction] = pay.input.split(".");
  return (
    <View className="mt-4 rounded-[20px] web:desktop:rounded-panel bg-surface">
      <Side
        label={t("You pay")}
        token={pay.token}
        danger={invalid}
        editable
        empty={!pay.input}
        value={`${groupDigits(integer ?? "", language)}${fraction === undefined ? "" : `${separatorOf(language)}${fraction}`}`}
        onSelect={() => {
          onSelect("from");
        }}
      />
      <View className="z-1 h-px items-center justify-center bg-border">
        <Pressable
          role="button"
          aria-label={t("Switch tokens")}
          disabled={!onFlip}
          hitSlop={8}
          className="size-11 items-center justify-center absolute rounded-full bg-background shadow-[0_0_0_4px_var(--surface)] active:bg-surface-secondary"
          onPress={onFlip}
        >
          <ArrowUpDown size={20} className={onFlip ? "text-foreground" : "text-subtle"} />
        </Pressable>
      </View>
      <Side
        label={t("You receive")}
        token={receive.token}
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
  danger = false,
  editable = false,
  empty,
  label,
  loading = false,
  onSelect,
  token,
  value,
}: {
  danger?: boolean;
  editable?: boolean;
  empty: boolean;
  label: string;
  loading?: boolean;
  onSelect: () => void;
  token?: Token;
  value: string;
}) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const size = value.length > 9 ? Math.max(18, Math.min(26, Math.floor(260 / value.length))) : 34;
  return (
    <View
      role="group"
      aria-label={label}
      className={cn("h-29 flex-row items-center gap-3 p-5", Platform.OS !== "web" && height < 700 && "h-23 py-2")}
    >
      <View className="flex-1 gap-0.5">
        <Text footnote className="text-muted" numberOfLines={1}>
          {label}
        </Text>
        {loading ? (
          <View className="h-10 justify-center">
            <Skeleton height={28} width={120} />
          </View>
        ) : (
          <View className="h-10 flex-row items-center">
            <Text
              emphasized
              numberOfLines={1}
              maxFontSizeMultiplier={1}
              className={cn("tabular-nums", danger ? "text-danger" : empty ? "text-subtle" : "text-foreground")}
              style={{ fontSize: size, lineHeight: 39, letterSpacing: size * -0.02 }}
            >
              {value}
            </Text>
            {editable && <Caret height={size * 0.8} />}
          </View>
        )}
      </View>
      {token ? (
        <Pressable
          role="button"
          aria-label={t("Select token")}
          accessibilityValue={Platform.OS === "web" ? undefined : { text: token.symbol }}
          className="h-11 flex-row items-center gap-2 rounded-full bg-background pr-3 pl-2 active:bg-surface-secondary"
          onPress={onSelect}
        >
          <AssetLogo symbol={token.symbol} uri={token.logoURI} chainId={token.chainId} width={28} height={28} network />
          <Text subHeadline emphasized numberOfLines={1}>
            {token.symbol}
          </Text>
          <ChevronDown size={16} />
        </Pressable>
      ) : (
        <Skeleton height={44} width={108} radius="round" />
      )}
    </View>
  );
}
