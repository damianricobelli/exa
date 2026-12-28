import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import { ArrowUpDown } from "../../generated/icons/arrow-up-down";
import useBack from "../../utils/use-back";
import MoneyField from "../desktop/money-field";
import Page from "../desktop/page";
import SendPage from "../desktop/send-page";
import TokenPill from "../desktop/token-pill";
import Chip from "../shared/chip";
import PriceChart from "../shared/price-chart";

import type { Token } from "@lifi/sdk";

export default function SwapPage({
  children,
  footer,
  header,
  invalid,
  message,
  onChange,
  onFlip,
  onPortion,
  onSelect,
  pay,
  portions,
  receive,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
  header?: React.ReactNode;
  invalid: boolean;
  message: React.ReactNode;
  onChange: (value: string) => void;
  onFlip?: () => void;
  onPortion: (percent: number) => void;
  onSelect: (side: "from" | "to") => void;
  pay: { input: string; token?: Token; whole: boolean };
  portions: boolean;
  receive: { loading: boolean; token?: Token; value: string };
}) {
  const { t } = useTranslation();
  const charted = [receive.token, pay.token].find((token) => token && Math.abs(Number(token.priceUSD) - 1) > 0.02);
  return (
    <SendPage
      title={t("Swap", { context: "home" })}
      footer={footer}
      form={
        <View className="gap-3">
          {header}
          <View className="gap-1">
            <MoneyField
              focused
              label={t("You pay")}
              decimals={pay.token?.decimals ?? 18}
              danger={invalid}
              value={pay.input}
              trailing={
                <TokenPill
                  label={t("You pay")}
                  chainId={pay.token?.chainId}
                  symbol={pay.token?.symbol}
                  uri={pay.token?.logoURI}
                  onPress={() => {
                    onSelect("from");
                  }}
                />
              }
              onChange={onChange}
            />
            <MoneyField
              readOnly
              label={t("You receive")}
              decimals={receive.token?.decimals ?? 18}
              loading={receive.loading}
              value={receive.value}
              trailing={
                <TokenPill
                  label={t("You receive")}
                  chainId={receive.token?.chainId}
                  symbol={receive.token?.symbol}
                  uri={receive.token?.logoURI}
                  onPress={() => {
                    onSelect("to");
                  }}
                />
              }
            />
            <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center">
              <Pressable
                role="button"
                aria-label={t("Switch tokens")}
                disabled={!onFlip}
                className="size-10 items-center justify-center rounded-full bg-surface-secondary shadow-[0_0_0_4px_var(--background)] active:scale-97 web:transition-transform"
                onPress={onFlip}
              >
                <ArrowUpDown size={20} className={onFlip ? "text-foreground" : "text-subtle"} />
              </Pressable>
            </View>
          </View>
          <View className="min-h-9.5 flex-row items-start justify-between gap-4">
            <View className="min-h-9.5 shrink justify-center">{message}</View>
            <View className="flex-row gap-1.5">
              {[25, 50, 75, 100].map((percent) => (
                <Chip
                  key={percent}
                  label={percent === 100 ? t("All") : `${percent}%`}
                  selected={percent === 100 && pay.whole}
                  disabled={!portions}
                  onPress={() => {
                    onPortion(percent);
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      }
      options={
        charted && (
          <View className="mt-9">
            <PriceChart
              key={`${charted.chainId}:${charted.address}`}
              title={charted.name}
              token={charted}
              symbol={charted.symbol}
            />
          </View>
        )
      }
    >
      {children}
    </SendPage>
  );
}

export function SwapGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  return (
    <Page
      title={t("Swap", { context: "home" })}
      onBack={() => {
        back(() => {
          router.dismissTo("/");
        });
      }}
    >
      <View className="min-h-100 justify-center">{children}</View>
    </Page>
  );
}
