import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { queryOptions, useQuery } from "@tanstack/react-query";

import countryName from "../../utils/countries";
import { formatFiat } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import reportError from "../../utils/report-error";
import { getPayAvailability, getPayQuotes } from "../../utils/server";
import useTimeZone from "../../utils/use-time-zone";
import CurrencyLogo from "../shared/currency-logo";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

export default function RateSheet({ onClose, open }: { onClose: () => void; open: boolean }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const timeZone = useTimeZone();
  const { data: availability, isPending: loading } = useQuery({ ...availabilityOptions(timeZone), enabled: open });
  const currencies = availability?.currencies ?? [];
  const {
    data: quotes,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    ...quotesOptions(currencies),
    staleTime: 60_000,
    enabled: open && currencies.length > 0,
    refetchInterval: 30_000,
  });
  return (
    <InfoSheet open={open} title={t("Exchange rate")} onClose={onClose}>
      <View>
        {loading && <Term label=" " loading value="" />}
        {currencies.map((currency) => {
          const rate = quotes?.rates[currency];
          return (
            <Term
              key={currency}
              leading={<CurrencyLogo currency={currency} size={20} />}
              label={countryName(currency.slice(0, 2), language) ?? currency}
              loading={isPending}
              value={rate && Number(rate) > 0 ? format(rate, currency, language) : "—"}
            />
          );
        })}
      </View>
      {isError || (!isPending && currencies.some((currency) => !(Number(quotes.rates[currency]) > 0))) ? (
        <View className="gap-4">
          <Text footnote className="text-muted">
            {t("We can’t get a quote right now. Try again in a moment.")}
          </Text>
          <Button
            variant="secondary"
            loading={isFetching}
            onPress={() => {
              refetch().catch(reportError);
            }}
          >
            <Button.Label>{t("Try again")}</Button.Label>
          </Button>
        </View>
      ) : (
        <Text footnote className="text-muted">
          {t("Rates are an estimate. You'll see the current rate before you confirm the payment.")}
        </Text>
      )}
    </InfoSheet>
  );
}

export function availabilityOptions(timeZone: null | string) {
  return queryOptions({
    queryKey: ["ramp", "pay", "available", timeZone],
    queryFn: getPayAvailability,
    staleTime: 60_000,
    meta: { events: ["kyc", "ramp"] },
  });
}

export function quotesOptions(currencies: Awaited<ReturnType<typeof getPayAvailability>>["currencies"] = []) {
  return queryOptions({
    queryKey: ["ramp", "pay", "quotes", currencies],
    queryFn: () => getPayQuotes(currencies),
    staleTime: 30_000,
    enabled: currencies.length > 0,
  });
}

export function format(rate: string, currency: string, language: string) {
  return `1 USDC = ${formatFiat(parseAmount(rate, 18), language, currency, 18)}`;
}
