import React, { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import SignInDialog from "./SignInDialog";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import useAuth from "../../utils/useAuth";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";
import TopicSheet from "../shared/TopicSheet";

export default function Passkeys() {
  const router = useRouter();
  const { t } = useTranslation();
  const { signIn, dialog, isPending } = useAuth();
  const [explaining, setExplaining] = useState(false);
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title=""
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(auth)");
        }}
      />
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
      <Footer>
        <Text caption className="pb-1 text-center text-muted">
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
          loading={isPending}
          onPress={() => {
            signIn({ method: "webauthn", register: true });
          }}
        >
          <Button.Label>{isPending ? t("Creating account") : t("Create passkey and account")}</Button.Label>
        </Button>
      </Footer>
      <TopicSheet
        topic="passkey"
        open={explaining}
        onClose={() => {
          setExplaining(false);
        }}
      />
      <SignInDialog {...dialog} />
    </SafeView>
  );
}
