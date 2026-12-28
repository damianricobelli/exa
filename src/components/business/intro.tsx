import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { QuestionSheet } from "./questions";
import { Check } from "../../generated/icons/check";
import { Headset } from "../../generated/icons/headset";
import errorToast from "../../utils/error-toast";
import { present } from "../../utils/intercom";
import { APIError } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import useDesktop from "../../utils/use-desktop";
import Door from "../auth/door";
import LogoutSheet from "../settings/logout-sheet";
import Footer from "../shared/footer";
import Group, { GroupRow } from "../shared/group";
import IconButton from "../shared/icon-button";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

import type useBeginKYC from "../../utils/use-begin-kyc";

export default function Intro({
  beginKYC,
  beginning,
}: {
  beginKYC: ReturnType<typeof useBeginKYC>["mutate"];
  beginning: boolean;
}) {
  const { t } = useTranslation();
  const desktop = useDesktop();
  const [sheet, setSheet] = useState<"documents" | "logout">();
  const title = t("Tell us about your company");
  const description = t("Your account is created. To use it, we need to verify your company.");
  const requirements = (
    <Group title={t("What you'll need")} note={t("Review takes 3 to 5 business days.")}>
      <GroupRow icon={Check} title={t("Company details and documents")} />
      <GroupRow icon={Check} title={t("Partners with 25% or more")} />
    </Group>
  );
  const documents = (
    <TextButton
      footnote
      align="start"
      onPress={() => {
        setSheet("documents");
      }}
    >
      {t("Which documents do I need?")}
    </TextButton>
  );
  const actions = (
    <Button
      className="web:desktop:min-h-13.5"
      loading={beginning}
      onPress={() => {
        beginKYC(undefined, {
          onError(error) {
            if (error instanceof APIError && error.code === 400) return;
            errorToast(error, t("We couldn't open the verification. Please try again."));
            reportError(error);
          },
        });
      }}
    >
      <Button.Label>{t("Verify my business")}</Button.Label>
    </Button>
  );
  const logout = (
    <TextButton
      footnote
      align={desktop ? "start" : "center"}
      className={desktop ? undefined : "leading-11"}
      onPress={() => {
        setSheet("logout");
      }}
    >
      {t("Log out")}
    </TextButton>
  );
  const sheets = (
    <>
      <QuestionSheet
        question="documents"
        open={sheet === "documents"}
        onClose={() => {
          setSheet(undefined);
        }}
      />
      <LogoutSheet
        open={sheet === "logout"}
        onClose={() => {
          setSheet(undefined);
        }}
      />
    </>
  );
  if (desktop) {
    return (
      <Door business footer={logout}>
        <Text
          emphasized
          role="heading"
          className="text-[clamp(2.25rem,3.6vw,3.25rem)] leading-[1.08] tracking-tight web:text-balance"
        >
          {title}
        </Text>
        <Text className="text-[1.125rem] leading-[1.45] text-muted">{description}</Text>
        <View className="self-stretch">{requirements}</View>
        {documents}
        <View className="mt-4 self-stretch">{actions}</View>
        {sheets}
      </Door>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="h-15 flex-row items-center justify-end px-4">
        <IconButton
          icon={Headset}
          aria-label={t("Talk to support")}
          onPress={() => {
            present().catch(reportError);
          }}
        />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow px-5 pt-4 pb-6"
        showsVerticalScrollIndicator={false}
      >
        <Text title emphasized role="heading" className="pb-3">
          {title}
        </Text>
        <Text footnote className="text-muted">
          {description}
        </Text>
        {requirements}
        <View className="mt-5 flex-row">{documents}</View>
      </ScrollView>
      <Footer>
        {actions}
        {logout}
      </Footer>
      {sheets}
    </SafeView>
  );
}
