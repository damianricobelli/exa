import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView } from "react-native";

import { useRouter } from "expo-router";

import { Check } from "../../generated/icons/check";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import useBack from "../../utils/use-back";
import { businessOrigin } from "../auth/sign-in-dialog";
import Footer from "../shared/footer";
import Group, { GroupRow } from "../shared/group";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function Companies() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Exa for business")}
        onBack={() => {
          back(() => {
            router.replace("/settings");
          });
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="px-5 pt-4 pb-6" showsVerticalScrollIndicator={false}>
        <Text title emphasized role="heading" className="pb-3">
          {t("A dollar account and cards for your team")}
        </Text>
        <Text footnote className="text-muted">
          {t("Receive by ACH, Wire, SEPA or USDC and pay for ads, software and vendors. You don't need a US company.")}
        </Text>
        <Group title={t("What you'll need")}>
          <GroupRow icon={Check} title={t("Company details and documents")} />
          <GroupRow icon={Check} title={t("Partners with 25% or more")} />
          <GroupRow icon={Check} title={t("The person who will use the card")} />
        </Group>
      </ScrollView>
      <Footer className="web:desktop:items-start">
        <Button
          onPress={() => {
            if (businessOrigin) openBrowser(businessOrigin, { external: true }).catch(reportError);
          }}
        >
          <Button.Label>{t("Start verification")}</Button.Label>
        </Button>
      </Footer>
    </SafeView>
  );
}
