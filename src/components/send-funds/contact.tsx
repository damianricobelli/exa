import React, { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Platform, Pressable, ScrollView, TextInput, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AccountRow from "./account-row";
import BankDetails from "./bank-details";
import ContactSheet from "./contact-sheet";
import DeleteContactSheet from "./delete-contact-sheet";
import NewAccountSheet from "./new-account-sheet";
import { ArrowUpRight } from "../../generated/icons/arrow-up-right";
import { Copy } from "../../generated/icons/copy";
import { Pencil } from "../../generated/icons/pencil";
import { Plus } from "../../generated/icons/plus";
import { Star } from "../../generated/icons/star";
import { Trash2 } from "../../generated/icons/trash-2";
import { UserX } from "../../generated/icons/user-x";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import useBack from "../../utils/use-back";
import useContacts, { type Contact as Person } from "../../utils/use-contacts";
import useDesktop from "../../utils/use-desktop";
import useInsets from "../../utils/use-insets";
import ActivityItem from "../activity/activity-item";
import ActivitySheet from "../activity/activity-sheet";
import Page from "../desktop/page";
import Split from "../desktop/split";
import Avatar from "../shared/avatar";
import EmptyState from "../shared/empty-state";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import Section from "../shared/section";
import Button from "../shared/styled-button";
import Switch from "../shared/switch";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

import type { ActivityItem as Item } from "../../utils/query-client";

export default function Contact() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const desktop = useDesktop();
  const insets = useInsets();
  const { id } = useLocalSearchParams();
  const { contacts, isPending, remove, update } = useContacts();
  const { data: activity } = useQuery<Item[]>({ queryKey: ["activity"] });
  const contact = contacts.find((item) => item.id === id);
  const [name, setName] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [limit, setLimit] = useState(4);
  const [selected, setSelected] = useState<Person["accounts"][number]>();
  const [sheet, setSheet] = useState<"account" | "choose" | "delete" | "new">();
  function goBack() {
    back(() => {
      router.replace("/send-funds");
    });
  }
  function close() {
    setSheet(undefined);
  }
  if (!contact) {
    return (
      <SafeView className="size-full bg-background">
        <Header title="" onBack={goBack} />
        {isPending ? (
          <View className="pt-4">
            <RowSkeleton />
            <RowSkeleton />
          </View>
        ) : (
          <EmptyState icon={UserX} title={t("This contact is no longer here")} />
        )}
      </SafeView>
    );
  }
  const values = new Set(contact.accounts.flatMap(({ value }) => (value ? [value.toLowerCase()] : [])));
  const movements =
    activity?.filter(
      (item) =>
        item.type === "sent" &&
        [item.receiver, item.offramp?.destination].some((value) => value && values.has(value.toLowerCase())),
    ) ?? [];
  const sheets = (
    <>
      <ContactSheet open={sheet === "choose"} contact={contact} onClose={close} />
      <NewAccountSheet open={sheet === "new"} contact={contact.id} onClose={close} />
      <InfoSheet open={sheet === "account"} title={selected?.name ?? ""} onClose={close}>
        {selected?.details ? (
          <BankDetails details={selected.details} />
        ) : (
          selected?.value && (
            <Pressable
              role="button"
              aria-label={t("Copy {{value}}", { value: selected.value })}
              className="min-h-14 flex-row items-center gap-3 rounded-2xl bg-surface px-4 py-3 active:opacity-70"
              onPress={() => {
                setStringAsync(selected.value ?? "")
                  .then(() => {
                    toast.success(t("Copied"));
                  })
                  .catch(reportError);
              }}
            >
              <Text subHeadline className="flex-1 wrap-anywhere">
                {selected.value}
              </Text>
              <Copy size={20} />
            </Pressable>
          )
        )}
        <View className="gap-2">
          <Button
            onPress={() => {
              close();
              selected?.open();
            }}
          >
            <Button.Label>{t("Send to this account")}</Button.Label>
          </Button>
          {selected?.edit && (
            <Button
              variant="secondary"
              onPress={() => {
                close();
                selected.edit?.();
              }}
            >
              <Button.Label>{t("Edit account")}</Button.Label>
            </Button>
          )}
          {contact.accounts.length > 1 && (
            <Button
              variant="secondary"
              onPress={() => {
                close();
                if (selected) remove({ accounts: [selected] });
              }}
            >
              <Button.Label className="text-danger">{t("Delete account")}</Button.Label>
            </Button>
          )}
        </View>
      </InfoSheet>
      <DeleteContactSheet
        contact={contact}
        open={sheet === "delete"}
        onClose={close}
        onDelete={() => {
          close();
          forget();
        }}
      />
      <ActivitySheet />
      {Platform.OS === "web" && (
        <View role="status" className="sr-only">
          <Text>{saved && name === undefined ? t("Name saved") : ""}</Text>
        </View>
      )}
    </>
  );
  const activityRows = (
    <>
      {movements.slice(0, limit).map((item) => (
        <ActivityItem key={item.id} columns={desktop ? "home" : undefined} item={item} />
      ))}
      {movements.length > limit && (
        <TextButton
          footnote
          className="leading-11"
          onPress={() => {
            setLimit(limit + 10);
          }}
        >
          {t("See {{count}} more", { count: Math.min(10, movements.length - limit) })}
        </TextButton>
      )}
    </>
  );
  const accountRows = (
    <>
      {contact.accounts.map((account) => (
        <AccountRow
          key={account.id}
          account={account}
          onPress={() => {
            setSelected(account);
            setSheet("account");
          }}
        />
      ))}
      <Row
        icon={Plus}
        title={t("Add another account")}
        trailing={null}
        onPress={() => {
          setSheet("new");
        }}
      />
    </>
  );
  const deletion = (
    <Row
      icon={Trash2}
      title={t("Delete contact")}
      titleClassName="text-danger"
      trailing={null}
      onPress={() => {
        if (contact.accounts.some(({ edit }) => edit)) setSheet("delete");
        else forget();
      }}
    />
  );
  if (desktop) {
    return (
      <Page title={t("Contact")} onBack={goBack}>
        <Split
          aside={
            <View className="gap-9 pt-2">
              <Section title={t("Accounts")} className="gap-2">
                {accountRows}
              </Section>
              <View>
                <Row
                  role="switch"
                  aria-checked={contact.favorite}
                  icon={Star}
                  title={t("Show first")}
                  trailing={<Switch checked={contact.favorite} />}
                  onPress={() => {
                    update(contact, { favorite: !contact.favorite });
                  }}
                />
                {deletion}
              </View>
            </View>
          }
        >
          <View className="gap-10">
            <View className="min-h-18 flex-row items-center gap-4 px-5">
              <Avatar name={contact.name} currency={contact.accounts[0]?.currency} size={72} />
              {name === undefined ? (
                <>
                  <View className="min-w-0 flex-1 flex-row items-center gap-1">
                    <Text title emphasized className="shrink" numberOfLines={1}>
                      {contact.name}
                    </Text>
                    <IconButton
                      icon={Pencil}
                      size={18}
                      className="text-subtle"
                      aria-label={t("Change the name, {{name}}", { name: contact.name })}
                      onPress={() => {
                        setName(contact.name);
                      }}
                    />
                  </View>
                  <Button
                    onPress={() => {
                      if (contact.accounts.length > 1) setSheet("choose");
                      else contact.accounts[0]?.open();
                    }}
                  >
                    <ArrowUpRight size={20} className="text-accent-foreground" />
                    <Button.Label>{t("Send", { context: "home" })}</Button.Label>
                  </Button>
                </>
              ) : (
                <>
                  <TextInput
                    ref={focus}
                    selectTextOnFocus
                    aria-label={t("Name")}
                    autoComplete="off"
                    enterKeyHint="done"
                    className="h-11.5 min-w-0 flex-1 rounded-control bg-surface px-4 font-semibold text-foreground ring-2 ring-focus outline-none"
                    value={name}
                    onChangeText={setName}
                    onSubmitEditing={save}
                    onKeyPress={({ nativeEvent: { key } }) => {
                      if (key === "Escape") setName(undefined);
                    }}
                  />
                  <Button
                    variant="secondary"
                    onPress={() => {
                      setName(undefined);
                    }}
                  >
                    <Button.Label>{t("Cancel")}</Button.Label>
                  </Button>
                  <Button disabled={!name.trim()} onPress={save}>
                    <Button.Label>{t("Save")}</Button.Label>
                  </Button>
                </>
              )}
            </View>
            <Section title={t("Transactions")} className="gap-2">
              {movements.length > 0 ? (
                activityRows
              ) : (
                <Text footnote className="px-5 text-muted">
                  {t("There's no activity with this contact yet.")}
                </Text>
              )}
            </Section>
          </View>
        </Split>
        {sheets}
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0" keyboard>
      <Header
        title=""
        onBack={goBack}
        trailing={
          <IconButton
            icon={contact.favorite ? Starred : Star}
            aria-label={t("Show first")}
            role="switch"
            aria-checked={contact.favorite}
            className={contact.favorite ? "text-link" : undefined}
            onPress={() => {
              update(contact, { favorite: !contact.favorite });
            }}
          />
        }
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-8 pt-7"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-2.5 px-5">
          <Avatar name={contact.name} currency={contact.accounts[0]?.currency} size={72} />
          {name === undefined ? (
            <Pressable
              role="button"
              aria-label={t("Change the name, {{name}}", { name: contact.name })}
              className="min-h-13 max-w-full flex-row items-center justify-center gap-2 rounded-2xl px-3 active:bg-surface web:hover:bg-surface"
              onPress={() => {
                setName(contact.name);
              }}
            >
              <Text title emphasized className="shrink text-center">
                {contact.name}
              </Text>
              <Pencil size={18} className="text-subtle" />
            </Pressable>
          ) : (
            <TextInput
              ref={focus}
              selectTextOnFocus
              aria-label={t("Name")}
              autoComplete="off"
              enterKeyHint="done"
              className="min-h-13 w-full rounded-2xl bg-surface px-3 text-center font-semibold text-title text-foreground ring-2 ring-focus outline-none"
              value={name}
              onChangeText={setName}
              onSubmitEditing={save}
            />
          )}
          {name === undefined ? (
            <Button
              className="mt-5 self-stretch"
              onPress={() => {
                if (contact.accounts.length > 1) setSheet("choose");
                else contact.accounts[0]?.open();
              }}
            >
              <ArrowUpRight size={20} className="text-accent-foreground" />
              <Button.Label>{t("Send", { context: "home" })}</Button.Label>
            </Button>
          ) : (
            <View className="mt-5 flex-row gap-2 self-stretch">
              <Button
                variant="secondary"
                className="flex-1"
                onPress={() => {
                  setName(undefined);
                }}
              >
                <Button.Label>{t("Cancel")}</Button.Label>
              </Button>
              <Button className="flex-1" disabled={!name.trim()} onPress={save}>
                <Button.Label>{t("Save")}</Button.Label>
              </Button>
            </View>
          )}
        </View>
        <Section title={t("Accounts")}>{accountRows}</Section>
        {movements.length > 0 && <Section title={t("Activity")}>{activityRows}</Section>}
        {deletion}
      </ScrollView>
      {sheets}
    </SafeView>
  );

  function forget() {
    if (!contact) return;
    goBack();
    remove(contact);
  }

  function save() {
    if (!contact || !name?.trim()) return;
    update(contact, { name: name.trim() });
    setName(undefined);
    setSaved(true);
    if (Platform.OS !== "web") AccessibilityInfo.announceForAccessibility(t("Name saved"));
  }
}

function focus(input: null | React.ComponentRef<typeof TextInput>) {
  input?.focus();
}

function Starred(properties: ComponentProps<typeof Star>) {
  return <Star {...properties} fill="currentColor" />;
}
