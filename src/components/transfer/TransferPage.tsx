import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type TextInput } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import ContactRow from "./ContactRow";
import Destinations from "./Destinations";
import LatestTransfers from "./LatestTransfers";
import Receive from "./Receive";
import Scheduled from "./Scheduled";
import Unfinished from "./Unfinished";
import Welcome from "./Welcome";
import { ClipboardPaste } from "../../generated/icons/ClipboardPaste";
import { Plus } from "../../generated/icons/Plus";
import { QrCode } from "../../generated/icons/QrCode";
import { Users } from "../../generated/icons/Users";
import reportError from "../../utils/reportError";
import useContacts, { type Contact } from "../../utils/useContacts";
import useDraft from "../../utils/useDraft";
import useIsBusiness from "../../utils/useIsBusiness";
import useNewcomer from "../../utils/useNewcomer";
import Page from "../desktop/Page";
import Split from "../desktop/Split";
import ContactSheet from "../send-funds/ContactSheet";
import NewAccountSheet from "../send-funds/NewAccountSheet";
import EmptyState from "../shared/EmptyState";
import RowSkeleton from "../shared/RowSkeleton";
import SearchInput from "../shared/SearchInput";
import Section from "../shared/Section";
import Button from "../shared/StyledButton";
import TextButton from "../shared/TextButton";

export default function TransferPage() {
  const { fresh, kyc } = useNewcomer();
  const { t } = useTranslation();
  const business = useIsBusiness();
  const router = useRouter();
  const { receiver, scheduled, type } = useLocalSearchParams();
  const { contacts, isPending } = useContacts();
  const restored = useDraft("send-funds", (): string => value);
  const [value, setValue] = useState(restored ?? (typeof receiver === "string" ? receiver : ""));
  const [scanned, setScanned] = useState(receiver);
  if (receiver !== scanned) {
    setScanned(receiver);
    if (typeof receiver === "string") setValue(receiver);
  }
  const [saved, setSaved] = useState(scheduled);
  if (scheduled !== saved) {
    setSaved(scheduled);
    setValue("");
  }
  const [limit, setLimit] = useState(8);
  const [chosen, setChosen] = useState<Contact>();
  const [sheet, setSheet] = useState<"account" | "new" | undefined>(
    type === "new" || type === "fiat" ? "new" : undefined,
  );
  const search = value.trim();
  function close() {
    setSheet(undefined);
  }
  return (
    <Page
      title={t("Transfer")}
      trailing={
        <Button
          variant="secondary"
          onPress={() => {
            router.push("/send-funds/qr");
          }}
        >
          <QrCode size={20} />
          <Button.Label>{business ? t("Scan QR code") : t("Pay with QR")}</Button.Label>
        </Button>
      }
    >
      <Split
        aside={
          <View className="gap-8">
            <Unfinished />
            <Scheduled />
            <Receive fresh={fresh} />
            {!fresh && <LatestTransfers limit={3} />}
          </View>
        }
      >
        {fresh ? (
          <Welcome kyc={kyc} />
        ) : (
          <View className="gap-3">
            <SearchInput
              ref={focus}
              className="mx-5"
              aria-label={t("Recipient")}
              placeholder={business ? t("Name, IBAN or 0x") : t("Name, alias, CVU, IBAN, PIX or 0x")}
              value={value}
              onChangeText={setValue}
              trailing={
                <Pressable
                  role="button"
                  aria-label={t("Paste")}
                  className="size-11 items-center justify-center rounded-2xl active:opacity-70"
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
            ) : contacts.length > 0 || isPending ? (
              <Section
                className="mt-4"
                title={t("Contacts")}
                icon={Plus}
                action={t("New account")}
                onPress={() => {
                  setSheet("new");
                }}
              >
                {isPending &&
                  contacts.length === 0 &&
                  Array.from({ length: 4 }, (_, index) => <RowSkeleton key={index} trailing={false} />)}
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
            ) : (
              <EmptyState
                icon={Users}
                title={t("You don't have contacts yet")}
                description={t("Paste an alias, an account or an address to send.")}
              >
                <Button
                  variant="secondary"
                  onPress={() => {
                    setSheet("new");
                  }}
                >
                  <Plus size={20} />
                  <Button.Label>{t("New account")}</Button.Label>
                </Button>
              </EmptyState>
            )}
          </View>
        )}
      </Split>
      <ContactSheet open={sheet === "account"} contact={chosen} onClose={close} />
      <NewAccountSheet open={sheet === "new"} onClose={close} />
    </Page>
  );
}

function focus(input: null | React.ComponentRef<typeof TextInput>) {
  input?.focus();
}
