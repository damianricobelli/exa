import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import Retry from "./retry";
import { payeeSummary } from "../../utils/bank-details";
import { holderQuery, isDestination, offrampCurrency, type Payee } from "../../utils/offramp";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { APIError } from "../../utils/server";
import useAccount from "../../utils/use-account";
import useBack from "../../utils/use-back";
import useContacts, { payeeId } from "../../utils/use-contacts";
import useDraft from "../../utils/use-draft";
import useSettled from "../../utils/use-settled";
import exa from "../../utils/wagmi/exa";
import Avatar from "../shared/avatar";
import Header from "../shared/header";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";

export default function Destination() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { contact, currency: currencyParameter, destination: destinationParameter } = useLocalSearchParams();
  const { link } = useContacts();
  const currency = offrampCurrency(currencyParameter);
  const { address } = useAccount({ config: exa });
  const copy = {
    ARS: {
      placeholder: t("CBU, CVU or alias"),
      invalid: t("Enter a 22-digit CBU/CVU or an alias of 6 to 20 characters."),
      notFound: t("We couldn't find an account for this CBU, CVU or alias."),
      hint: "",
    },
    BRL: {
      placeholder: t("Pix key"),
      invalid: t("Enter a CPF, phone with +55, email or random Pix key."),
      hint: t("Phone keys need +55."),
      notFound: t("We couldn't find an account for this Pix key."),
    },
    COP: {
      placeholder: t("Bre-B key"),
      invalid: t("Enter a Bre-B key: @ key, phone with +57, document or email."),
      hint: t("Phone keys need +57."),
      notFound: t("We couldn't find an account for this Bre-B key."),
    },
  };
  const restored = useDraft("send-funds/destination", (): string => value);
  const [value, setValue] = useState(
    () => restored ?? (typeof destinationParameter === "string" ? destinationParameter : ""),
  );
  const destination = value.trim();
  const settled = useSettled(destination);
  const valid = isDestination(destination, currency);
  const {
    data: holder,
    error,
    refetch,
  } = useQuery({
    ...holderQuery(settled, currency ?? "ARS"),
    enabled: isDestination(settled, currency),
  });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", address] });

  if (!currency) return <Redirect href="/send-funds" />;

  const current = settled === destination;
  const found = valid && current ? holder : undefined;
  const failure = valid && current ? error : undefined;
  const missing = failure instanceof APIError && failure.text === "invalid key";
  const message = missing
    ? copy[currency].notFound
    : destination && !valid && current
      ? copy[currency].invalid
      : copy[currency].hint;
  const known = payees?.filter(
    (payee) =>
      payee.currency === currency &&
      `${payee.name} ${payee.destination}`.toLowerCase().includes(destination.toLowerCase()),
  );

  function choose(chosen: string) {
    queryClient.setQueryData(["offramp", "destination"], chosen);
    router.navigate({ pathname: "/send-funds/offramp-amount", params: { currency } });
  }

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Send", { context: "home" })}
        onBack={() => {
          back(() => {
            router.replace({ pathname: "/send-funds", params: { type: "new" } });
          });
        }}
      />
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 py-4">
        <View className="gap-2 px-5">
          <SearchInput
            icon={false}
            aria-label={copy[currency].placeholder}
            placeholder={copy[currency].placeholder}
            value={value}
            onChangeText={setValue}
          />
          {!!message && (
            <Text role={missing ? "alert" : undefined} className={missing ? "text-danger" : "text-muted"} caption>
              {message}
            </Text>
          )}
          {!!failure && !missing && (
            <Retry
              message={t("Couldn't search this account. Please try again.")}
              onRetry={() => {
                refetch().catch(reportError);
              }}
            />
          )}
        </View>
        {found ? (
          <PayeeRow
            payee={{ ...found, currency, destination }}
            onPress={() => {
              if (typeof contact === "string") {
                queryClient.setQueryData<Payee[]>(["contacts", "payees", address], (old = []) => [
                  { ...found, currency, destination },
                  ...old.filter((payee) => payee.currency !== currency || payee.destination !== destination),
                ]);
                link(contact, payeeId(currency, destination));
                router.dismissTo({ pathname: "/send-funds/contact", params: { id: contact } });
                return;
              }
              choose(destination);
            }}
          />
        ) : (
          valid && !failure && <PendingRow />
        )}
        {!found && contact === undefined && !!known?.length && (
          <Section title={t("Recent")}>
            {known.map((payee) => (
              <PayeeRow
                key={payee.destination}
                payee={payee}
                onPress={() => {
                  choose(payee.destination);
                }}
              />
            ))}
          </Section>
        )}
      </ScrollView>
    </SafeView>
  );
}

function PayeeRow({
  onPress,
  payee: { account, currency, destination, legalId, name },
}: {
  onPress: () => void;
  payee: Payee;
}) {
  const { t } = useTranslation();
  return (
    <Row
      leading={<Avatar name={name} currency={currency} />}
      aria-label={name}
      title={name}
      subtitle={[payeeSummary({ account, destination }, t), legalId].filter(Boolean).join("\n")}
      onPress={onPress}
    />
  );
}

function PendingRow() {
  return (
    <View className="min-h-15 flex-row items-center gap-3 px-5 py-2" aria-busy>
      <Skeleton height={40} width={40} radius={20} />
      <View className="gap-2">
        <Skeleton height={16} width={180} />
        <Skeleton height={14} width={220} />
      </View>
    </View>
  );
}
