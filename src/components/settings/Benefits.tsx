import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import { isBase } from "@exactly/common/generated/chain";

import { ChartLine } from "../../generated/icons/ChartLine";
import { CreditCard } from "../../generated/icons/CreditCard";
import { Landmark } from "../../generated/icons/Landmark";
import { Plane } from "../../generated/icons/Plane";
import { restrictedCountries } from "../../utils/lifi";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import { getRampProviders, origin } from "../../utils/server";
import useBack from "../../utils/useBack";
import useIsBusiness from "../../utils/useIsBusiness";
import useKYC from "../../utils/useKYC";
import Header from "../shared/Header";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Benefits() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const business = useIsBusiness();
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
        {benefits.map(({ icon, title }, index) => (
          <Row
            key={title}
            icon={icon}
            title={title}
            onPress={() => {
              setSelected(index);
              setOpen(true);
            }}
          />
        ))}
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
