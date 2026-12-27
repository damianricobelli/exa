import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform, Pressable, ScrollView, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import Logo from "../../assets/images/logo.svg";
import { Banknote } from "../../generated/icons/Banknote";
import { Bell } from "../../generated/icons/Bell";
import { Building2 } from "../../generated/icons/Building2";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { CreditCard } from "../../generated/icons/CreditCard";
import { EyeOff } from "../../generated/icons/EyeOff";
import { FileText } from "../../generated/icons/FileText";
import { Gift } from "../../generated/icons/Gift";
import { Headset } from "../../generated/icons/Headset";
import { KeyRound } from "../../generated/icons/KeyRound";
import { LogOut } from "../../generated/icons/LogOut";
import { QrCode } from "../../generated/icons/QrCode";
import { SendHorizontal } from "../../generated/icons/SendHorizontal";
import { ShieldCheck } from "../../generated/icons/ShieldCheck";
import release from "../../generated/release";
import currencyName from "../../utils/currencyName";
import { useSubmitCoverage } from "../../utils/e2e";
import { present } from "../../utils/intercom";
import logout from "../../utils/logout";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import { toast } from "../../utils/toast";
import { reload, settle } from "../../utils/update";
import useAccount from "../../utils/useAccount";
import useBusiness from "../../utils/useBusiness";
import useColor from "../../utils/useColor";
import useIsBusiness from "../../utils/useIsBusiness";
import useLocalCurrency from "../../utils/useLocalCurrency";
import { businessOrigin } from "../auth/SignInDialog";
import { isBaseTheme } from "../context/ThemeProvider";
import CopyAddressSheet from "../shared/CopyAddressSheet";
import Group, { GroupRow } from "../shared/Group";
import Header from "../shared/Header";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Segments from "../shared/Segments";
import Button from "../shared/StyledButton";
import Switch from "../shared/Switch";
import Text from "../shared/Text";

import type { CardDetails } from "../../utils/server";

export default function Settings() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const background = useColor("background");
  const { address } = useAccount();
  const { currency } = useLocalCurrency();
  const isBusiness = useIsBusiness();
  const { current: business } = useBusiness();
  const { data: card } = useQuery<CardDetails>({ queryKey: ["card", "details"] });
  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });
  const { data: theme = "system" } = useQuery<"dark" | "light" | "system">({ queryKey: ["settings", "theme"] });
  const { mutate: submitCoverage, isSuccess: submitted } = useSubmitCoverage();
  const [sheet, setSheet] = useState<"address" | "logout">();
  const close = () => {
    setSheet(undefined);
  };
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Settings")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo("/(main)/(tabs)");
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
          title={t("Your Exa account")}
          subtitle={
            <Text footnote className="font-mono text-muted">
              {address ? shortenHex(address, 4, 4) : ""}
            </Text>
          }
          trailing={<QrCode size={22} className="text-subtle" />}
          onPress={() => {
            setSheet("address");
          }}
        />
        <Group title={t("Account")}>
          <GroupRow
            icon={ShieldCheck}
            title={t("Identity verification")}
            onPress={() => {
              router.push("/identity");
            }}
          />
          <GroupRow
            icon={KeyRound}
            title={t("Passkey and access")}
            onPress={() => {
              router.push("/access");
            }}
          />
          {card && (
            <GroupRow
              icon={CreditCard}
              title={t("Card limits")}
              onPress={() => {
                router.push("/card-limits");
              }}
            />
          )}
          <GroupRow
            icon={FileText}
            title={t("Statement and payments")}
            onPress={() => {
              router.push("/pay-mode");
            }}
          />
        </Group>
        {!isBaseTheme && (
          <Group title={t("Theme")} note={theme === "system" ? t("Automatic follows your phone's theme.") : undefined}>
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
        )}
        <Group title={t("Preferences")}>
          {Platform.OS !== "web" && (
            <GroupRow
              icon={Bell}
              title={t("Notifications")}
              onPress={() => {
                Linking.openSettings().catch(reportError);
              }}
            />
          )}
          <GroupRow
            icon={Banknote}
            title={t("Local currency")}
            value={currency ? currencyName(currency, language) : undefined}
            onPress={() => {
              router.push("/currency");
            }}
          />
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
        </Group>
        <Group title={t("More from Exa")}>
          <GroupRow
            icon={Gift}
            title={t("Benefits")}
            onPress={() => {
              router.push("/benefits");
            }}
          />
          {(!!business || (!isBusiness && !isBase && !!businessOrigin)) && (
            <GroupRow
              icon={Building2}
              title={t("Exa for business")}
              onPress={() => {
                router.push(business ? "/business" : "/companies");
              }}
            />
          )}
        </Group>
        <Group title={t("Help")}>
          <GroupRow
            icon={CircleHelp}
            title={t("Help center")}
            onPress={() => {
              router.push("/help");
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
        <Group>
          <GroupRow
            icon={LogOut}
            title={t("Log out")}
            trailing={null}
            onPress={() => {
              setSheet("logout");
            }}
          />
        </Group>
        {process.env.EXPO_PUBLIC_ENV === "e2e" && (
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
        )}
        <Pressable
          role="button"
          hitSlop={12}
          className="mt-6 self-center active:opacity-70"
          onPress={() => {
            setStringAsync(release)
              .then(() => {
                toast.success(t("Copied!"), { duration: 1000 });
              })
              .catch(reportError);
          }}
        >
          <Text footnote className="text-center text-muted">
            {t("Version {{version}}", { version: release })}
          </Text>
        </Pressable>
      </ScrollView>
      <CopyAddressSheet open={sheet === "address"} onClose={close} />
      <InfoSheet open={sheet === "logout"} title={t("Log out?")} onClose={close}>
        <Text subHeadline className="text-muted">
          {t("You'll need your passkey to come back.")}
        </Text>
        <View className="gap-2">
          <Button
            variant="danger"
            onPress={() => {
              const idle = queryClient.isMutating() === 0;
              close();
              logout()
                .then(async () => {
                  if (!idle) return;
                  await settle();
                  if (!queryClient.getQueryData(["credential"])) await reload("/(auth)");
                })
                .catch(reportError);
            }}
          >
            <Button.Label>{t("Log out")}</Button.Label>
          </Button>
          <Button variant="secondary" onPress={close}>
            <Button.Label>{t("Stay in Exa")}</Button.Label>
          </Button>
        </View>
      </InfoSheet>
    </SafeView>
  );
}
