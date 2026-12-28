import React, { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";

import { Check } from "../../generated/icons/check";
import { Search } from "../../generated/icons/search";
import countryName from "../../utils/countries";
import currencyName from "../../utils/currency-name";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import searchText from "../../utils/search-text";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useLocalCurrency, { localRatesOptions } from "../../utils/use-local-currency";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function Currency() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const [search, setSearch] = useState("");
  const { currency: selected } = useLocalCurrency();
  const { data: rates, isPending } = useQuery(localRatesOptions);
  const query = searchText(useDeferredValue(search));
  const currencies = useMemo(
    () =>
      Object.keys(rates ?? {})
        .filter((currency) => currency !== "USD")
        .map((currency) => {
          const country = countryName(currency.slice(0, 2), language) ?? "";
          const name = currencyName(currency, language);
          return { country, currency, name, text: searchText(country, currency, name) };
        })
        .sort(
          (a, b) =>
            Number(b.currency === selected) - Number(a.currency === selected) || a.name.localeCompare(b.name, language),
        ),
    [language, rates, selected],
  );
  function goBack() {
    back(() => {
      router.replace("/settings");
    });
  }
  return (
    <SafeView className="size-full bg-background pb-0 web:desktop:h-[calc(100dvh-128px)]">
      <Header title={t("Local currency")} onBack={goBack} />
      <SearchInput
        className="mx-5 mt-4 web:desktop:mt-0"
        aria-label={t("Country or currency")}
        placeholder={t("Country or currency")}
        value={search}
        onChangeText={setSearch}
      />
      <FlashList
        data={query ? currencies.filter(({ text }) => text.includes(query)) : currencies}
        keyExtractor={({ currency }) => currency}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <Text footnote className="px-5 pt-3 pb-3 text-muted">
            {t("It's used to show your balance on the home screen. Your money stays in dollars.")}
          </Text>
        }
        ListEmptyComponent={
          isPending ? (
            <>
              {Array.from({ length: 6 }, (_, index) => (
                <RowSkeleton key={index} />
              ))}
            </>
          ) : search ? (
            <EmptyState
              icon={Search}
              title={t("No results")}
              description={t("Try the country or the code, like Chile or CLP.")}
            >
              <TextButton
                footnote
                onPress={() => {
                  setSearch("");
                }}
              >
                {t("Clear search")}
              </TextButton>
            </EmptyState>
          ) : (
            <EmptyState
              icon={Search}
              title={t("No exchange rates right now")}
              description={t("Try again in a moment.")}
            />
          )
        }
        renderItem={({ item: { country, currency, name } }) => (
          <Row
            role="radio"
            aria-checked={currency === selected}
            selected={desktop ? currency === selected : undefined}
            title={name}
            subtitle={country}
            trailing={
              currency === selected ? (
                <Check size={20} className="text-link" />
              ) : (
                <Text subHeadline className="text-muted">
                  {currency}
                </Text>
              )
            }
            onPress={() => {
              selectionAsync().catch(reportError);
              queryClient.setQueryData(["settings", "currency"], currency);
              if (!desktop) goBack();
            }}
          />
        )}
      />
    </SafeView>
  );
}
