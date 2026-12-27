import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { getName, registerLocale } from "i18n-iso-countries/index";
import en from "i18n-iso-countries/langs/en.json";
import es from "i18n-iso-countries/langs/es.json";
import pt from "i18n-iso-countries/langs/pt.json";

import { formatFiat } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import reportError from "../../utils/reportError";
import { getPayAvailability, getPayQuotes } from "../../utils/server";
import useTimeZone from "../../utils/useTimeZone";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import Text from "../shared/Text";

registerLocale(en);
registerLocale(es);
registerLocale(pt);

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
              label={getName(currency.slice(0, 2), language.split("-")[0] ?? "en") ?? currency}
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

export function flag(currency: string) {
  return String.fromCodePoint(0x1_f1_a5 + (currency.codePointAt(0) ?? 0), 0x1_f1_a5 + (currency.codePointAt(1) ?? 0));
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
