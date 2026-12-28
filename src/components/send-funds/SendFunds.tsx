import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import ContactSheet from "./ContactSheet";
import NewAccountSheet from "./NewAccountSheet";
import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import { Plus } from "../../generated/icons/Plus";
import { QrCode } from "../../generated/icons/QrCode";
import { Users } from "../../generated/icons/Users";
import reportError from "../../utils/reportError";
import useBack from "../../utils/useBack";
import useContacts, { type Contact } from "../../utils/useContacts";
import useDesktop from "../../utils/useDesktop";
import useDraft from "../../utils/useDraft";
import useInsets from "../../utils/useInsets";
import EmptyState from "../shared/EmptyState";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import TextButton from "../shared/TextButton";
import ContactRow from "../transfer/ContactRow";
import Destinations from "../transfer/Destinations";
import TransferPage from "../transfer/TransferPage";

export default function SendFunds() {
  const desktop = useDesktop();
  const { receiver, type } = useLocalSearchParams();
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const { t } = useTranslation();
  const { contacts, isPending } = useContacts();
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
            {contacts.length > 0 ? (
              <Section title={t("Contacts")} className="-mt-2">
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
            ) : (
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
