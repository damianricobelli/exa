import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";

import { ChartLine } from "../../generated/icons/chart-line";
import { CreditCard } from "../../generated/icons/credit-card";
import { Landmark } from "../../generated/icons/landmark";
import { Plane } from "../../generated/icons/plane";
import { restrictedCountries } from "../../utils/lifi";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import { getRampProviders, origin } from "../../utils/server";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import useKYC from "../../utils/use-kyc";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Benefits() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const business = useIsBusiness();
  const desktop = useDesktop();
  const { approved } = useKYC();
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const redirectURL = `${origin}/add-funds`;
  const { data: providers } = useQuery({
    queryKey: ["ramp", "providers", country, redirectURL],
    queryFn: () => getRampProviders(country, redirectURL),
    enabled: !!country && !isBase,
    staleTime: Infinity,
  });
  const [selected, setSelected] = useState(0);
  const [open, setOpen] = useState(false);
  const benefits = [
    ...(approved && !business
      ? [
          {
            action: t("Go to Visa"),
            description: t(
              "Your card includes car rental discounts, travel assistance and more. Visa provides the benefits.",
            ),
            icon: CreditCard,
            onPress: () => {
              openBrowser(
                `https://help.exactly.app/${language.split("-")[0] ?? "en"}/articles/11172343-visa-signature-benefits-with-your-exa-card`,
              ).catch(reportError);
            },
            title: "Visa Signature",
          },
          {
            action: t("Go to Pax Assistance"),
            description: t("Pay with your Exa Card and get discounts on Pax Assistance plans."),
            icon: Plane,
            onPress: () => {
              openBrowser("https://www.paxassistance.com/exacard", { external: true }).catch(reportError);
            },
            title: t("Travel insurance"),
          },
        ]
      : []),
    ...(providers?.bridge.on.currencies.some((item) => typeof item === "string")
      ? [
          {
            action: t("See my accounts"),
            description: t("Receive transfers with your own account details. Everything arrives as USDC."),
            icon: Landmark,
            onPress: () => {
              router.navigate("/add-funds");
            },
            title: t("Accounts in dollars and euros"),
          },
        ]
      : []),
    ...(restrictedCountries.has(country ?? "")
      ? []
      : [
          {
            action: t("Explore stocks"),
            description: t("Buy NVIDIA, Tesla, Apple and more, at any time."),
            icon: ChartLine,
            onPress: () => {
              router.navigate({ pathname: "/explore", params: { filter: "stocks" } });
            },
            title: t("Stocks"),
          },
        ]),
  ];
  const benefit = benefits[selected];
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Benefits")}
        onBack={() => {
          back(() => {
            router.replace("/settings");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="pt-4 pb-12" showsVerticalScrollIndicator={false}>
        <View className="web:desktop:mx-5 web:desktop:rounded-panel web:desktop:bg-surface">
          <View className="web:desktop:pane-scope web:desktop:py-1.5">
            {benefits.map(({ description, icon, title }, index) => (
              <Row
                key={title}
                icon={icon}
                title={title}
                subtitle={desktop ? description : undefined}
                onPress={() => {
                  setSelected(index);
                  setOpen(true);
                }}
              />
            ))}
          </View>
        </View>
      </ScrollView>
      <InfoSheet
        open={open}
        title={benefit?.title ?? ""}
        onClose={() => {
          setOpen(false);
        }}
      >
        <Text subHeadline>{benefit?.description}</Text>
        <Button
          onPress={() => {
            setOpen(false);
            benefit?.onPress();
          }}
        >
          <Button.Label>{benefit?.action}</Button.Label>
        </Button>
      </InfoSheet>
    </SafeView>
  );
}
