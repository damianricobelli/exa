import React, { use, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import Destinations from "./Destinations";
import LatestTransfers from "./LatestTransfers";
import Receive from "./Receive";
import Scheduled from "./Scheduled";
import TransferPage from "./TransferPage";
import Unfinished from "./Unfinished";
import Welcome from "./Welcome";
import { Plus } from "../../generated/icons/Plus";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { schedulesOptions } from "../../utils/schedules";
import useContacts, { type Contact } from "../../utils/useContacts";
import useDesktop from "../../utils/useDesktop";
import useIsBusiness from "../../utils/useIsBusiness";
import useNewcomer from "../../utils/useNewcomer";
import useScrolled from "../../utils/useScrolled";
import useTabPress from "../../utils/useTabPress";
import TabBarContext from "../context/TabBarContext";
import ContactSheet from "../send-funds/ContactSheet";
import NewAccountSheet from "../send-funds/NewAccountSheet";
import Avatar from "../shared/Avatar";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Text from "../shared/Text";
import TitleBar, { LargeTitle } from "../shared/TitleBar";

export default function Transfer() {
  const { t } = useTranslation();
  const router = useRouter();
  const hint = useIsBusiness() ? t("Name, IBAN or 0x") : t("Name, alias, CVU, IBAN, PIX or 0x");
  const desktop = useDesktop();
  const { contacts } = useContacts();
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
              <Unfinished />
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
