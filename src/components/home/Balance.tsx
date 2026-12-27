import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { ArrowUpDown } from "../../generated/icons/ArrowUpDown";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { selectBalance } from "../../utils/isProcessing";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useTimeZone from "../../utils/useTimeZone";
import { availabilityOptions, quotesOptions } from "../qr/RateSheet";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";

import type { ActivityItem } from "../../utils/queryClient";

export default function Balance({
  averageRate,
  pending,
  total,
}: {
  averageRate?: bigint;
  pending: boolean;
  total: bigint;
}) {
  const router = useRouter();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const { data: processing } = useQuery<ActivityItem[], Error, number>({
    queryKey: ["activity"],
    enabled: country === "US",
    select: selectBalance,
  });
  const { data: currency } = useQuery({
    ...availabilityOptions(useTimeZone()),
    select: ({ currencies }) => currencies[0],
  });
  const { data: local } = useQuery<boolean>({ queryKey: ["settings", "local-balance"] });
  const { data: rate } = useQuery({
    ...quotesOptions(currency ? [currency] : undefined),
    enabled: !!currency && local,
    select: ({ rates }) => Number(currency && rates[currency]),
  });
  const converted = !!local && !!currency && !!rate;
  const amount = Number(total) / 1e18;
  const text = converted
    ? (amount * rate).toLocaleString(language, { style: "currency", currency, maximumFractionDigits: 0 })
    : `$${amount.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <View className="gap-1 px-4">
      {pending ? (
        <View className="h-15 justify-center">
          <Skeleton height={46} width={220} radius={12} />
        </View>
      ) : (
        <Pressable
          role="button"
          aria-label={`${t("Your money")}, ${hidden ? "***" : text}`}
          className="h-15 flex-row items-center gap-1 self-start active:opacity-70"
          onPress={() => {
            selectionAsync().catch(reportError);
            router.push("/portfolio");
          }}
        >
          <Text
            sensitive
            emphasized
            adjustsFontSizeToFit
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            className="shrink text-[46px] leading-[60px] tracking-tighter tabular-nums"
          >
            {text}
          </Text>
          <ChevronRight size={24} className="text-subtle" />
        </Pressable>
      )}
      <View className="min-h-6 flex-row flex-wrap items-center gap-x-5 gap-y-2">
        {pending ? (
          <Skeleton height={16} width={140} />
        ) : (
          <>
            {!!averageRate && (
              <TextButton
                footnote
                onPress={() => {
                  router.push({ pathname: "/portfolio", params: { tab: "collateral" } });
                }}
              >
                {t("Earns {{rate}} yearly", {
                  rate: (Number(averageRate) / 1e18).toLocaleString(language, {
                    style: "percent",
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  }),
                })}
              </TextButton>
            )}
            {currency && (
              <Pressable
                role="button"
                hitSlop={12}
                className="flex-row items-center gap-1.5 active:opacity-70"
                onPress={() => {
                  selectionAsync().catch(reportError);
                  queryClient.setQueryData(["settings", "local-balance"], !local);
                }}
              >
                <Text footnote className="text-muted">
                  {local ? t("See in dollars") : t("See in {{currency}}", { currency })}
                </Text>
                <ArrowUpDown size={14} className="text-muted" />
              </Pressable>
            )}
            {country === "US" && !!processing && (
              <TextButton
                footnote
                className="text-muted"
                onPress={() => {
                  router.push("/activity");
                }}
              >
                {t("Processing balance {{amount}}", {
                  amount: `$${processing.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                })}
              </TextButton>
            )}
          </>
        )}
      </View>
    </View>
  );
}
