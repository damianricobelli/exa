import React, { use, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import Destinations from "./destinations";
import LatestTransfers from "./latest-transfers";
import Receive from "./receive";
import Scheduled from "./scheduled";
import TransferPage from "./transfer-page";
import Welcome from "./welcome";
import { Plus } from "../../generated/icons/plus";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { schedulesOptions } from "../../utils/schedules";
import useContacts, { type Contact } from "../../utils/use-contacts";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import useNewcomer from "../../utils/use-newcomer";
import useScrolled from "../../utils/use-scrolled";
import useTabPress from "../../utils/use-tab-press";
import TabBarContext from "../context/tab-bar-context";
import ContactSheet from "../send-funds/contact-sheet";
import NewAccountSheet from "../send-funds/new-account-sheet";
import Retry from "../send-funds/retry";
import Avatar from "../shared/avatar";
import RefreshControl from "../shared/refresh-control";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import Text from "../shared/text";
import TitleBar, { LargeTitle } from "../shared/title-bar";

export default function Transfer() {
  const { t } = useTranslation();
  const router = useRouter();
  const hint = useIsBusiness() ? t("Name, IBAN or 0x") : t("Name, alias, CVU, IBAN, PIX or 0x");
  const desktop = useDesktop();
  const { contacts, failed, retry } = useContacts();
  const [chosen, setChosen] = useState<Contact>();
  const [sheet, setSheet] = useState<"account" | "new">();
  function close() {
    setSheet(undefined);
  }
  const { scheduled } = useLocalSearchParams();
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(scheduled);
  if (scheduled !== saved) {
    setSaved(scheduled);
    setSearch("");
  }
  const { onScroll, scrolled } = useScrolled();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useTabPress("transfer", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    refresh().catch(reportError);
  });
  const { fresh, kyc } = useNewcomer();
  const text = search.trim();
  if (desktop) return <TransferPage />;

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
              placeholder={hint}
              aria-label={hint}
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
                    router.navigate("/send-funds");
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
                          router.navigate({ pathname: "/send-funds/contact", params: { id: contact.id } });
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
              {!fresh && failed && (
                <View className="px-5">
                  <Retry message={t("Couldn't load your bank contacts.")} onRetry={retry} />
                </View>
              )}
              <Scheduled />
              <Receive fresh={fresh} />
              {!fresh && <LatestTransfers />}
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
