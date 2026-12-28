import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { ArrowUpDown } from "../../generated/icons/arrow-up-down";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { useProcessingBalance } from "../../utils/is-processing";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useDesktop from "../../utils/use-desktop";
import useLocalCurrency from "../../utils/use-local-currency";
import SensitiveButton from "../shared/sensitive-button";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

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
  const desktop = useDesktop();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const processing = useProcessingBalance(country === "US");
  const { currency, rate } = useLocalCurrency();
  const { data: local } = useQuery<boolean>({ queryKey: ["settings", "local-balance"] });
  const converted = !!local && !!currency && !!rate;
  const amount = Number(total) / 1e18;
  const text = converted
    ? (amount * rate).toLocaleString(language, { style: "currency", currency, maximumFractionDigits: 0 })
    : usd(amount, language);
  return (
    <View className="gap-1.5 px-5 pt-3 web:desktop:gap-0 web:desktop:pt-2">
      {pending ? (
        <View className="h-15 justify-center">
          <Skeleton height={46} width={220} radius={12} />
        </View>
      ) : desktop ? (
        <View className="flex-row items-center gap-2.5">
          <Text
            sensitive
            emphasized
            role="heading"
            aria-level={1}
            numberOfLines={1}
            className="text-[3.5rem] leading-[1.1] tracking-[-0.025em] tabular-nums"
          >
            {text}
          </Text>
          <SensitiveButton />
        </View>
      ) : (
        <Pressable
          role="button"
          aria-label={`${t("Your money")}, ${hidden ? "***" : text}`}
          className="-mx-3 flex-row items-center gap-1.5 self-start rounded-2xl px-3 py-1 active:bg-surface"
          onPress={() => {
            selectionAsync().catch(reportError);
            router.navigate("/portfolio");
          }}
        >
          <Text
            sensitive
            emphasized
            adjustsFontSizeToFit
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            className="shrink leading-[51px] tracking-[-0.02em] tabular-nums"
            style={{ fontSize: text.length > 17 ? 28 : text.length > 13 ? 36 : 46 }}
          >
            {text}
          </Text>
          <ChevronRight size={22} className="text-subtle" />
        </Pressable>
      )}
      <View className="mt-5 min-h-8 web:desktop:mt-0 web:desktop:min-h-0 web:desktop:pt-2 flex-row flex-wrap items-center gap-x-5 web:desktop:empty:hidden">
        {pending ? (
          <Skeleton height={16} width={140} />
        ) : (
          <>
            {!!averageRate && (
              <TextButton
                footnote
                onPress={() => {
                  router.navigate({ pathname: "/portfolio", params: { tab: "collateral" } });
                }}
              >
                {t("Earns {{rate}} yearly", {
                  rate: (Number(averageRate) / 1e18).toLocaleString(language, {
                    style: "percent",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                })}
              </TextButton>
            )}
            {currency && (
              <Pressable
                role="button"
                hitSlop={12}
                className="-mx-3 -my-1 flex-row items-center gap-1.5 rounded-2xl px-3 py-1 active:bg-surface web:hover:bg-surface"
                onPress={() => {
                  selectionAsync().catch(reportError);
                  queryClient.setQueryData(["settings", "local-balance"], !local);
                }}
              >
                <Text footnote className="text-muted">
                  {local
                    ? t("See in dollars")
                    : currency === "ARS"
                      ? t("See in pesos")
                      : t("See in {{currency}}", { currency })}
                </Text>
                <ArrowUpDown size={16} className="text-muted" />
              </Pressable>
            )}
            {country === "US" && !!processing && (
              <TextButton
                footnote
                className="text-muted"
                onPress={() => {
                  router.navigate("/activity");
                }}
              >
                {t("Processing balance {{amount}}", {
                  amount: usd(processing, language),
                })}
              </TextButton>
            )}
          </>
        )}
      </View>
    </View>
  );
}
