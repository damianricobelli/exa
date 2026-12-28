import React, { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Platform, ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import tenants from "@exactly/common/tenants";

import Door from "./door";
import SignInDialog from "./sign-in-dialog";
import { ChevronLeft } from "../../generated/icons/chevron-left";
import openBrowser from "../../utils/open-browser";
import reportError from "../../utils/report-error";
import { origin } from "../../utils/server";
import useAuth from "../../utils/use-auth";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import Footer from "../shared/footer";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";
import TextButton from "../shared/text-button";
import TopicSheet from "../shared/topic-sheet";

export default function Passkeys() {
  const router = useRouter();
  const back = useBack();
  const { t } = useTranslation();
  const desktop = useDesktop();
  const { signIn, dialog, isPending } = useAuth();
  const [explaining, setExplaining] = useState(false);
  function goBack() {
    back(() => {
      router.replace("/(auth)");
    });
  }
  const actions = (
    <>
      <Text caption className="pb-1 text-center text-muted web:desktop:text-left">
        <Trans
          i18nKey="By continuing, I accept the <terms>Terms & Conditions</terms>"
          components={{
            terms: (
              <Text
                caption
                role="link"
                className="text-link"
                onPress={() => {
                  openBrowser("https://intercom.help/exa-app/en/articles/9942510-exa-app-terms-and-conditions").catch(
                    reportError,
                  );
                }}
              />
            ),
          }}
        />
      </Text>
      <Button
        className="web:desktop:min-h-13.5"
        loading={isPending}
        onPress={() => {
          signIn({ method: "webauthn", register: true });
        }}
      >
        <Button.Label>{isPending ? t("Creating account") : t("Create passkey and account")}</Button.Label>
      </Button>
    </>
  );
  const dialogs = (
    <>
      <TopicSheet
        topic="passkey"
        open={explaining}
        onClose={() => {
          setExplaining(false);
        }}
      />
      <SignInDialog {...dialog} />
    </>
  );
  if (desktop) {
    return (
      <Door business={Platform.OS === "web" && Object.hasOwn(tenants, origin)}>
        <View className="-ml-1">
          <TextButton footnote align="start" icon={ChevronLeft} onPress={goBack}>
            {t("Go back")}
          </TextButton>
        </View>
        <Text
          emphasized
          role="heading"
          className="text-[clamp(2.25rem,3.6vw,3.25rem)] leading-[1.08] tracking-tight web:text-balance"
        >
          {t("Create your account with a passkey")}
        </Text>
        <Text className="text-[1.125rem] leading-[1.45] text-muted">
          {t(
            "You sign in and confirm with your fingerprint, your face or the code of your computer or phone. There's no password to remember.",
          )}
        </Text>
        <Text subHeadline className="text-muted">
          {t(
            "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single device and you lose it, you lose your access.",
          )}
        </Text>
        <TextButton
          footnote
          align="start"
          onPress={() => {
            setExplaining(true);
          }}
        >
          {t("How it works")}
        </TextButton>
        <View className="mt-4 gap-2.5 self-stretch">{actions}</View>
        {dialogs}
      </Door>
    );
  }
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header title="" onBack={goBack} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="grow justify-center px-5 py-4"
        showsVerticalScrollIndicator={false}
      >
        <Text title emphasized role="heading" className="max-w-72">
          {t("Create your account with a passkey")}
        </Text>
        <View className="mt-4 gap-3">
          <Text subHeadline>
            {t(
              "You sign in and confirm with your face, your fingerprint or your phone's code. There's no password to remember.",
            )}
          </Text>
          <Text subHeadline>
            {t(
              "Save it in a manager that syncs, like iCloud Keychain or Google. If it lives on a single phone and you lose it, you lose your access.",
            )}
          </Text>
        </View>
        <View className="mt-3 flex-row">
          <TextButton
            footnote
            className="leading-11"
            onPress={() => {
              setExplaining(true);
            }}
          >
            {t("How it works")}
          </TextButton>
        </View>
      </ScrollView>
      <Footer>{actions}</Footer>
      {dialogs}
    </SafeView>
  );
}
