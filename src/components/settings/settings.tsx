import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shorten-hex";

import LogoutSheet from "./logout-sheet";
import Logo from "../../assets/images/logo.svg";
import { Banknote } from "../../generated/icons/banknote";
import { Bell } from "../../generated/icons/bell";
import { Building2 } from "../../generated/icons/building-2";
import { CircleHelp } from "../../generated/icons/circle-help";
import { CreditCard } from "../../generated/icons/credit-card";
import { EyeOff } from "../../generated/icons/eye-off";
import { FileText } from "../../generated/icons/file-text";
import { Gift } from "../../generated/icons/gift";
import { Headset } from "../../generated/icons/headset";
import { KeyRound } from "../../generated/icons/key-round";
import { LogOut } from "../../generated/icons/log-out";
import { QrCode } from "../../generated/icons/qr-code";
import { SendHorizontal } from "../../generated/icons/send-horizontal";
import { ShieldCheck } from "../../generated/icons/shield-check";
import release from "../../generated/release";
import currencyName from "../../utils/currency-name";
import { useSubmitCoverage } from "../../utils/e2e";
import { present } from "../../utils/intercom";
import { manage } from "../../utils/onesignal";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import useAccount from "../../utils/use-account";
import useBack from "../../utils/use-back";
import useColor from "../../utils/use-color";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import useLocalCurrency from "../../utils/use-local-currency";
import { businessOrigin } from "../auth/sign-in-dialog";
import { isBaseTheme } from "../context/theme-provider";
import Group, { GroupRow } from "../shared/group";
import Header from "../shared/header";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import Segments from "../shared/segments";
import Switch from "../shared/switch";
import Text from "../shared/text";

import type { CardDetails } from "../../utils/server";

export default function Settings() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const background = useColor("background");
  const { address } = useAccount();
  const { currency } = useLocalCurrency();
  const business = useIsBusiness();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: theme = "system" } = useQuery<"dark" | "light" | "system">({ queryKey: ["settings", "theme"] });
  const { mutate: submitCoverage, isSuccess: submitted } = useSubmitCoverage();
  const [sheet, setSheet] = useState<"logout">();
  const close = () => {
    setSheet(undefined);
  };
  const themes = !isBaseTheme && (
    <Group
      title={t("Theme")}
      note={
        theme === "system"
          ? desktop
            ? t("Automatic follows your computer's theme.")
            : t("Automatic follows your phone's theme.")
          : undefined
      }
    >
      <Segments
        className="bg-transparent p-0"
        items={[
          { key: "system", label: t("Automatic") },
          { key: "light", label: t("Light") },
          { key: "dark", label: t("Dark") },
        ]}
        value={theme}
        onChange={(value) => {
          queryClient.setQueryData(["settings", "theme"], value);
        }}
      />
    </Group>
  );
  const localCurrency = (
    <GroupRow
      icon={Banknote}
      title={t("Local currency")}
      value={currency ? currencyName(currency, language) : undefined}
      onPress={() => {
        router.navigate("/currency");
      }}
    />
  );
  const amounts = (
    <GroupRow
      role="switch"
      aria-checked={!!hidden}
      icon={EyeOff}
      title={t("Hide amounts")}
      trailing={<Switch checked={!!hidden} />}
      onPress={() => {
        queryClient.setQueryData(["settings", "sensitive"], !hidden);
      }}
    />
  );
  const logout = (
    <Group>
      <GroupRow
        icon={LogOut}
        title={t("Log out")}
        titleClassName="text-danger"
        trailing={null}
        onPress={() => {
          setSheet("logout");
        }}
      />
    </Group>
  );
  const coverage = process.env.EXPO_PUBLIC_ENV === "e2e" && (
    <Group>
      <GroupRow
        icon={SendHorizontal}
        title="Submit coverage"
        value={submitted ? t("Finished") : undefined}
        trailing={null}
        onPress={() => {
          submitCoverage();
        }}
      />
    </Group>
  );
  const version = (
    <Pressable
      role="button"
      hitSlop={12}
      className="mt-6 self-center web:desktop:self-start web:desktop:ml-4 active:opacity-70"
      onPress={() => {
        setStringAsync(release)
          .then(() => {
            toast.success(t("Copied!"));
          })
          .catch(reportError);
      }}
    >
      <Text footnote className="text-center text-muted">
        {t("Version {{version}}", { version: release })}
      </Text>
    </Pressable>
  );
  if (desktop)
    return (
      <>
        <Header title={t("Preferences")} />
        <View className="-mt-6 px-5">
          {themes}
          <Group title={t("Amounts")}>
            {localCurrency}
            {amounts}
          </Group>
          {logout}
          {coverage}
          {version}
        </View>
        <LogoutSheet open={sheet === "logout"} onClose={close} />
      </>
    );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Settings")}
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-12" showsVerticalScrollIndicator={false}>
        <Row
          className="-mx-3 mt-4 min-h-19"
          disabled={!address}
          aria-label={t("Your address")}
          leading={
            <View className="size-14 items-center justify-center rounded-full bg-foreground">
              <Logo width={24} height={24} color={background} />
            </View>
          }
          emphasized
          title={business ? t("Your business account") : t("Your Exa account")}
          subtitle={
            <Text footnote className="font-mono text-muted">
              {address ? shortenHex(address, 4, 4) : ""}
            </Text>
          }
          trailing={<QrCode size={22} className="text-subtle" />}
          onPress={() => {
            router.navigate("/add-funds/add-crypto");
          }}
        />
        <Group title={t("Account")}>
          <GroupRow
            icon={business ? Building2 : ShieldCheck}
            title={business ? t("Your business") : t("Identity verification")}
            onPress={() => {
              router.navigate(business ? "/business" : "/identity");
            }}
          />
          <GroupRow
            icon={KeyRound}
            title={t("Passkey and access")}
            onPress={() => {
              router.navigate("/access");
            }}
          />
          {card && (
            <GroupRow
              icon={CreditCard}
              title={t("Card limits")}
              onPress={() => {
                router.navigate("/card-limits");
              }}
            />
          )}
          <GroupRow
            icon={FileText}
            title={t("Statement and payments")}
            onPress={() => {
              router.navigate("/pay-mode");
            }}
          />
        </Group>
        {themes}
        <Group title={t("Preferences")}>
          {Platform.OS !== "web" && (
            <GroupRow
              icon={Bell}
              title={t("Notifications")}
              onPress={() => {
                manage().catch(reportError);
              }}
            />
          )}
          {localCurrency}
          {amounts}
        </Group>
        <Group title={t("More from Exa")}>
          <GroupRow
            icon={Gift}
            title={t("Benefits")}
            onPress={() => {
              router.navigate("/benefits");
            }}
          />
          {!business && !isBase && !!businessOrigin && (
            <GroupRow
              icon={Building2}
              title={t("Exa for business")}
              onPress={() => {
                router.navigate("/companies");
              }}
            />
          )}
        </Group>
        <Group title={t("Help")}>
          <GroupRow
            icon={CircleHelp}
            title={t("Help center")}
            onPress={() => {
              router.navigate("/help");
            }}
          />
          <GroupRow
            icon={Headset}
            title={t("Talk to support")}
            onPress={() => {
              present().catch(reportError);
            }}
          />
        </Group>
        {logout}
        {coverage}
        {version}
      </ScrollView>
      <LogoutSheet open={sheet === "logout"} onClose={close} />
    </SafeView>
  );
}
