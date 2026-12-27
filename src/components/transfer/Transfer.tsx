import React, { use, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import Destinations from "./Destinations";
import Scheduled from "./Scheduled";
import Welcome from "./Welcome";
import { Clock } from "../../generated/icons/Clock";
import { Plus } from "../../generated/icons/Plus";
import { formatFiat, useOpenOfframp } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import queryClient, { type ActivityItem } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { schedulesOptions } from "../../utils/schedules";
import useContacts, { type Contact } from "../../utils/useContacts";
import useKYC from "../../utils/useKYC";
import useRampProviders from "../../utils/useRampProviders";
import useScrolled from "../../utils/useScrolled";
import useTabPress from "../../utils/useTabPress";
import TabBarContext from "../context/TabBarContext";
import RampButton from "../ramp/RampButton";
import ContactSheet from "../send-funds/ContactSheet";
import NewAccountSheet from "../send-funds/NewAccountSheet";
import Avatar from "../shared/Avatar";
import CryptoRow from "../shared/CryptoRow";
import LatestActivity from "../shared/LatestActivity";
import RefreshControl from "../shared/RefreshControl";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Text from "../shared/Text";
import TitleBar, { LargeTitle } from "../shared/TitleBar";

export default function Transfer() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const unfinished = useOpenOfframp();
  const { contacts } = useContacts();
  const [chosen, setChosen] = useState<Contact>();
  const [sheet, setSheet] = useState<"account" | "new">();
  function close() {
    setSheet(undefined);
  }
  const { providers } = useRampProviders("onramp");
  const { scheduled } = useLocalSearchParams();
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(scheduled);
  if (scheduled !== saved) {
    setSaved(scheduled);
    setSearch("");
  }
  const { onScroll, scrolled } = useScrolled();
  const { data: activity, isPending } = useQuery<ActivityItem[]>({ queryKey: ["activity"] });
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useTabPress("transfer", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });
  const { isFetched: known, status: kyc } = useKYC();
  const fresh = known && activity?.length === 0 && contacts.length === 0 && !unfinished;
  const text = search.trim();
  const banks = (["manteca", "bridge"] as const)
    .flatMap((provider) =>
      (providers?.[provider].on.currencies ?? []).flatMap((currency) =>
        typeof currency === "string" ? [{ currency, provider, status: providers?.[provider].status }] : [],
      ),
    )
    .filter(({ currency }, index, all) => all.findIndex((other) => other.currency === currency) === index)
    .slice(0, 3);

  return (
    <SafeView className="size-full bg-background pb-0">
      <TitleBar title={t("Transfer")} scrolled={scrolled} />
      <ScrollView
        ref={scrollRef}
        scrollEventThrottle={32}
        onScroll={onScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: use(TabBarContext) }}
        refreshControl={<RefreshControl onRefresh={refresh} />}
      >
        <LargeTitle>{t("Transfer")}</LargeTitle>
        <View className="gap-8 pb-8">
          {fresh ? (
            <Welcome kyc={kyc} />
          ) : (
            <SearchInput
              className="mx-5 -mb-3"
              placeholder={t("Name, alias, CVU, IBAN, PIX or 0x")}
              aria-label={t("Name, alias, CVU, IBAN, PIX or 0x")}
              value={search}
              onChangeText={setSearch}
            />
          )}
          {text ? (
            <Destinations search={text} />
          ) : (
            <>
              {!fresh && (
                <Section
                  title={t("Send to")}
                  action={t("See everyone")}
                  onPress={() => {
                    router.push("/send-funds");
                  }}
                >
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="px-5">
                    {contacts.slice(0, 12).map((contact) => (
                      <Pressable
                        key={contact.id}
                        role="button"
                        aria-label={contact.name}
                        className="-mx-1 w-20 items-center gap-2 rounded-2xl py-2 active:bg-surface"
                        onPress={() => {
                          if (contact.accounts.length > 1) {
                            setChosen(contact);
                            setSheet("account");
                          } else contact.accounts[0]?.open();
                        }}
                        onLongPress={() => {
                          router.push({ pathname: "/send-funds/contact", params: { id: contact.id } });
                        }}
                      >
                        <Avatar name={contact.name} currency={contact.accounts[0]?.currency} size={56} />
                        <Text caption numberOfLines={1} className="px-1">
                          {contact.name.split(" ")[0]}
                        </Text>
                      </Pressable>
                    ))}
                    <Pressable
                      role="button"
                      aria-label={t("New account")}
                      className="-mx-1 w-20 items-center gap-2 rounded-2xl py-2 active:bg-surface"
                      onPress={() => {
                        setSheet("new");
                      }}
                    >
                      <View className="size-14 items-center justify-center rounded-full bg-surface">
                        <Plus size={22} />
                      </View>
                      <Text caption numberOfLines={1}>
                        {t("New")}
                      </Text>
                    </Pressable>
                  </ScrollView>
                </Section>
              )}
              {unfinished && (
                <Row
                  icon={Clock}
                  title={t("Finish sending {{amount}}", {
                    amount: formatFiat(parseAmount(unfinished.amount), language, unfinished.currency),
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
              <Scheduled />
              <Section
                title={fresh ? t("You can already receive") : t("Receive")}
                action={fresh ? undefined : t("View all", { context: "items" })}
                onPress={() => {
                  router.push("/add-funds");
                }}
              >
                {banks.map(
                  ({ currency, provider, status }) =>
                    status && (
                      <RampButton
                        key={currency}
                        currency={currency}
                        direction="onramp"
                        provider={provider}
                        status={status}
                      />
                    ),
                )}
                <CryptoRow
                  onPress={() => {
                    router.push("/add-funds/add-crypto");
                  }}
                />
              </Section>
              {!fresh && (
                <LatestActivity
                  title={t("Latest transfers")}
                  loading={isPending}
                  activity={activity?.filter(({ type }) => type === "sent" || type === "received")}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>
      <ContactSheet open={sheet === "account"} contact={chosen} onClose={close} />
      <NewAccountSheet open={sheet === "new"} onClose={close} />
    </SafeView>
  );
}

function refresh() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["activity"], exact: true }),
    queryClient.invalidateQueries({ queryKey: schedulesOptions.queryKey }),
  ]);
}
