import React, { use, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { isAddress } from "viem";
import { normalize } from "viem/ens";

import shortenHex from "@exactly/common/shortenHex";

import { ArrowDownToLine } from "../../generated/icons/ArrowDownToLine";
import { Clock } from "../../generated/icons/Clock";
import { Coins } from "../../generated/icons/Coins";
import { Landmark } from "../../generated/icons/Landmark";
import { QrCode } from "../../generated/icons/QrCode";
import { Wallet } from "../../generated/icons/Wallet";
import { formatFiat, isDestination, offrampCurrencies, useOpenOfframp, type Payee } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import queryClient, { type ActivityItem } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useTabPress from "../../utils/useTabPress";
import exa from "../../utils/wagmi/exa";
import TabBarContext from "../context/TabBarContext";
import Blocky from "../shared/Blocky";
import IconButton from "../shared/IconButton";
import LatestActivity from "../shared/LatestActivity";
import RefreshControl from "../shared/RefreshControl";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Text from "../shared/Text";

export default function Transfer() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { address } = useAccount();
  const { address: exaAccount } = useAccount({ config: exa });
  const unfinished = useOpenOfframp();
  const [search, setSearch] = useState("");
  const { data: saved } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "saved", address] });
  const { data: recent } = useQuery<Contact[] | undefined>({ queryKey: ["contacts", "recent", address] });
  const { data: payees } = useQuery<Payee[] | undefined>({ queryKey: ["contacts", "payees", exaAccount] });
  const { data: activity, isPending } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useTabPress("transfer", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });
  const text = search.trim();
  const crypto = isAddress(text) || named(text);
  const currencies = crypto ? [] : offrampCurrencies.filter((currency) => isDestination(text, currency));
  const query = text.toLowerCase();
  const people = [...(saved ?? []), ...(recent ?? [])]
    .filter((contact, index, all) => all.findIndex((other) => other.address === contact.address) === index)
    .filter((contact) => `${contact.ens} ${contact.address}`.toLowerCase().includes(query));
  const banks = (payees ?? []).filter((payee) => `${payee.name} ${payee.destination}`.toLowerCase().includes(query));

  function open(payee: Pick<Payee, "currency" | "destination">) {
    queryClient.setQueryData(["offramp", "destination"], payee.destination);
    router.push({ pathname: "/send-funds/offramp-amount", params: { currency: payee.currency } });
  }

  return (
    <SafeView className="size-full bg-background pb-0">
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
        refreshControl={<RefreshControl onRefresh={refresh} />}
      >
        <View className="gap-8 pb-8">
          <View className="gap-4 px-4 pt-2">
            <Text title2 emphasized role="heading" className="min-h-11">
              {t("Transfer")}
            </Text>
            <View className="flex-row items-center gap-2">
              <SearchInput
                className="flex-1"
                placeholder={t("Name, address, CBU or alias")}
                aria-label={t("Name, address, CBU or alias")}
                value={search}
                onChangeText={setSearch}
              />
              <IconButton
                icon={QrCode}
                aria-label={t("Scan QR code")}
                onPress={() => {
                  router.push("/send-funds/qr");
                }}
              />
            </View>
          </View>
          {(crypto || currencies.length > 0) && (
            <View>
              {crypto && (
                <Row
                  icon={Wallet}
                  title={t("Send digital assets")}
                  subtitle={isAddress(text) ? shortenHex(text, 6, 6) : text}
                  onPress={() => {
                    router.push({ pathname: "/send-funds/receiver", params: { receiver: text } });
                  }}
                />
              )}
              {currencies.map((currency) => (
                <Row
                  key={currency}
                  icon={Landmark}
                  title={t("Send {{symbol}}", { symbol: currency })}
                  subtitle={text}
                  onPress={() => {
                    router.push({ pathname: "/send-funds/destination", params: { currency, destination: text } });
                  }}
                />
              ))}
            </View>
          )}
          {people.length + banks.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4">
              {banks.map((payee) => (
                <Person
                  key={`${payee.currency}:${payee.destination}`}
                  label={payee.name}
                  onPress={() => {
                    open(payee);
                  }}
                >
                  <Landmark size={22} />
                </Person>
              ))}
              {people.map((contact) => (
                <Person
                  key={contact.address}
                  label={contact.ens || shortenHex(contact.address, 4, 4)}
                  onPress={() => {
                    router.push({
                      pathname: "/send-funds/receiver",
                      params: { receiver: contact.ens || contact.address },
                    });
                  }}
                >
                  <Blocky seed={contact.address} />
                </Person>
              ))}
            </ScrollView>
          )}
          {!text && (
            <>
              {unfinished && (
                <Row
                  icon={Clock}
                  title={t("Finish sending {{amount}}", {
                    amount: `${unfinished.currency} ${formatFiat(parseAmount(unfinished.amount), language)}`,
                  })}
                  subtitle={t("to {{name}}", { name: unfinished.name })}
                  onPress={() => {
                    queryClient.setQueryData(["offramp", "destination"], unfinished.destination);
                    router.push({
                      pathname: "/send-funds/offramp-review",
                      params: { currency: unfinished.currency, amount: unfinished.amount },
                    });
                  }}
                />
              )}
              <Section title={t("Send")}>
                <Row
                  icon={Landmark}
                  title={t("Bank account")}
                  subtitle={t("Pesos, dollars, euros and more")}
                  onPress={() => {
                    router.push({ pathname: "/send-funds", params: { type: "fiat" } });
                  }}
                />
                <Row
                  icon={Wallet}
                  title={t("Digital assets")}
                  subtitle={t("To an address or ENS name")}
                  onPress={() => {
                    router.push("/send-funds/receiver");
                  }}
                />
              </Section>
              <Section title={t("Receive")}>
                <Row
                  icon={ArrowDownToLine}
                  title={t("From a bank")}
                  onPress={() => {
                    router.push({ pathname: "/add-funds", params: { type: "fiat" } });
                  }}
                />
                <Row
                  icon={Coins}
                  title={t("Digital assets")}
                  onPress={() => {
                    router.push("/add-funds/assets");
                  }}
                />
              </Section>
              <LatestActivity
                title={t("Latest transfers")}
                loading={isPending}
                activity={activity?.filter(({ type }) => type === "sent" || type === "received")}
              />
            </>
          )}
        </View>
      </ScrollView>
    </SafeView>
  );
}

function Person({ children, label, onPress }: { children: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      className="w-20 items-center gap-2 rounded-2xl py-2 active:opacity-70"
      onPress={onPress}
    >
      <View className="size-12 items-center justify-center overflow-hidden rounded-full bg-surface">{children}</View>
      <Text caption numberOfLines={1} className="text-muted">
        {label}
      </Text>
    </Pressable>
  );
}

function named(text: string) {
  if (!/\.eth$/i.test(text)) return false;
  try {
    return !!normalize(text);
  } catch {
    return false;
  }
}

type Contact = { address: string; ens: string };

function refresh() {
  return queryClient.invalidateQueries({ queryKey: ["activity"], exact: true });
}
