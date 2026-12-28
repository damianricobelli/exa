import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import ContactSheet from "./contact-sheet";
import NewAccountSheet from "./new-account-sheet";
import Retry from "./retry";
import { ClipboardPaste } from "../../generated/icons/clipboard-paste";
import { Plus } from "../../generated/icons/plus";
import { QrCode } from "../../generated/icons/qr-code";
import { Users } from "../../generated/icons/users";
import reportError from "../../utils/report-error";
import useBack from "../../utils/use-back";
import useContacts, { type Contact } from "../../utils/use-contacts";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useInsets from "../../utils/use-insets";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import TextButton from "../shared/text-button";
import ContactRow from "../transfer/contact-row";
import Destinations from "../transfer/destinations";
import TransferPage from "../transfer/transfer-page";

export default function SendFunds() {
  const desktop = useDesktop();
  const { receiver, type } = useLocalSearchParams();
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const { t } = useTranslation();
  const { contacts, failed, isPending, retry } = useContacts();
  const restored = useDraft("send-funds", (): string => value);
  const [value, setValue] = useState(restored ?? (typeof receiver === "string" ? receiver : ""));
  const [scanned, setScanned] = useState(receiver);
  if (receiver !== scanned) {
    setScanned(receiver);
    if (typeof receiver === "string") setValue(receiver);
  }
  const [limit, setLimit] = useState(7);
  const [chosen, setChosen] = useState<Contact>();
  const [sheet, setSheet] = useState<"account" | "new" | undefined>(
    type === "new" || type === "fiat" ? "new" : undefined,
  );
  const search = value.trim();
  function close() {
    setSheet(undefined);
  }

  if (desktop) return <TransferPage />;

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Send", { context: "home" })}
        trailing={
          <IconButton
            icon={QrCode}
            aria-label={t("Scan QR code")}
            onPress={() => {
              router.navigate("/send-funds/qr");
            }}
          />
        }
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow gap-3 pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        <SearchInput
          className="mx-5"
          icon={false}
          aria-label={t("Recipient")}
          placeholder={t("Name, alias, CVU, IBAN, PIX or 0x")}
          value={value}
          onChangeText={setValue}
          trailing={
            <Pressable
              role="button"
              aria-label={t("Paste")}
              className="size-12 items-center justify-center rounded-2xl active:opacity-70"
              onPress={() => {
                getStringAsync()
                  .then((text) => {
                    setValue(text.trim());
                  })
                  .catch(reportError);
              }}
            >
              <ClipboardPaste size={22} />
            </Pressable>
          }
        />
        {search ? (
          <Destinations search={search} />
        ) : (
          <>
            <Row
              icon={Plus}
              title={t("New account")}
              onPress={() => {
                setSheet("new");
              }}
            />
            {failed && (
              <View className="px-5">
                <Retry message={t("Couldn't load your bank contacts.")} onRetry={retry} />
              </View>
            )}
            {contacts.length > 0 ? (
              <Section title={t("Contacts")} className={failed ? "mt-4" : "-mt-2"}>
                {contacts.slice(0, limit).map((contact) => (
                  <ContactRow
                    key={contact.id}
                    contact={contact}
                    onChoose={() => {
                      setChosen(contact);
                      setSheet("account");
                    }}
                  />
                ))}
                {contacts.length > limit && (
                  <TextButton
                    footnote
                    className="leading-11"
                    onPress={() => {
                      setLimit(limit + 10);
                    }}
                  >
                    {t("See {{count}} more", { count: Math.min(10, contacts.length - limit) })}
                  </TextButton>
                )}
              </Section>
            ) : isPending ? (
              <>
                <RowSkeleton trailing={false} />
                <RowSkeleton trailing={false} />
                <RowSkeleton trailing={false} />
              </>
            ) : failed ? undefined : (
              <EmptyState
                icon={Users}
                title={t("You don't have contacts yet")}
                description={t("Paste an alias, an account or an address to send.")}
              />
            )}
          </>
        )}
      </ScrollView>
      <ContactSheet open={sheet === "account"} contact={chosen} onClose={close} />
      <NewAccountSheet open={sheet === "new"} onClose={close} />
    </SafeView>
  );
}
