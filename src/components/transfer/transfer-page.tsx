import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type TextInput } from "react-native";

import { getStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import ContactRow from "./contact-row";
import Destinations from "./destinations";
import LatestTransfers from "./latest-transfers";
import Receive from "./receive";
import Scheduled from "./scheduled";
import Welcome from "./welcome";
import { ClipboardPaste } from "../../generated/icons/clipboard-paste";
import { Plus } from "../../generated/icons/plus";
import { QrCode } from "../../generated/icons/qr-code";
import { Users } from "../../generated/icons/users";
import reportError from "../../utils/report-error";
import useContacts, { type Contact } from "../../utils/use-contacts";
import useDraft from "../../utils/use-draft";
import useIsBusiness from "../../utils/use-is-business";
import useNewcomer from "../../utils/use-newcomer";
import Page from "../desktop/page";
import Split from "../desktop/split";
import ContactSheet from "../send-funds/contact-sheet";
import NewAccountSheet from "../send-funds/new-account-sheet";
import Retry from "../send-funds/retry";
import EmptyState from "../shared/empty-state";
import RowSkeleton from "../shared/row-skeleton";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import Button from "../shared/styled-button";
import TextButton from "../shared/text-button";

export default function TransferPage() {
  const { fresh, kyc } = useNewcomer();
  const { t } = useTranslation();
  const business = useIsBusiness();
  const router = useRouter();
  const resultsRef = useRef<HTMLDivElement>(null);
  const { receiver, scheduled, type } = useLocalSearchParams();
  const { contacts, failed, isPending, retry } = useContacts();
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
        !fresh && (
          <Button
            variant="secondary"
            onPress={() => {
              router.navigate("/send-funds/qr");
            }}
          >
            <QrCode size={20} />
            <Button.Label>{business ? t("Scan QR code") : t("Pay with QR")}</Button.Label>
          </Button>
        )
      }
    >
      <Split
        aside={
          <View className="gap-8">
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
              onSubmitEditing={() => {
                resultsRef.current?.querySelector("button")?.click();
              }}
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
              <div ref={resultsRef} className="contents">
                <Destinations search={search} />
              </div>
            ) : contacts.length > 0 || isPending || failed ? (
              <Section
                className="mt-4"
                title={t("Contacts")}
                icon={Plus}
                action={t("New account")}
                onPress={() => {
                  setSheet("new");
                }}
              >
                {failed && (
                  <View className="px-5">
                    <Retry message={t("Couldn't load your bank contacts.")} onRetry={retry} />
                  </View>
                )}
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
