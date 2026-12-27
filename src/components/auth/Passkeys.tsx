import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import SignInDialog from "./SignInDialog";
import passkeys from "../../assets/images/passkeys.webp";
import { Key } from "../../generated/icons/Key";
import { X } from "../../generated/icons/X";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import useAuth from "../../utils/useAuth";
import IconButton from "../shared/IconButton";
import Image from "../shared/Image";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Passkeys() {
  const router = useRouter();
  const { t } = useTranslation();

  const { signIn, dialog, isPending: loading } = useAuth();

  return (
    <SafeView className="size-full bg-background">
      <View className="size-full p-4">
        <View className="absolute right-6 z-1">
          <IconButton
            icon={X}
            size={25}
            className="text-muted"
            aria-label={t("Close")}
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(auth)");
              }
            }}
          />
        </View>
        <View className="justify-center items-center grow shrink">
          <Image source={passkeys} contentFit="contain" className="w-full aspect-square shrink px-6" />
          <View className="gap-6 justify-center">
            <Text emphasized title className="text-link text-center">
              {t("A secure and easy way to access your account")}
            </Text>
            <Text className="text-[13px] text-muted text-center">
              {t(
                "To keep your account secure, Exa App uses passkeys, a passwordless authentication method protected by your device biometric verification.",
              )}
            </Text>
          </View>
        </View>
        <View className="items-stretch self-stretch">
          <View className="flex-row self-stretch justify-center">
            <Text className="text-[11px] text-subtle">
              <Trans
                i18nKey="By continuing, I accept the <terms>Terms & Conditions</terms>"
                components={{
                  terms: (
                    <Text
                      role="link"
                      className="text-[11px] text-link"
                      onPress={() => {
                        openBrowser(
                          "https://intercom.help/exa-app/en/articles/9942510-exa-app-terms-and-conditions",
                        ).catch(reportError);
                      }}
                    />
                  ),
                }}
              />
            </Text>
          </View>
          <View>
            <View className="flex-row self-stretch">
              <Button
                className="flex-1 mt-4 mb-6"
                loading={loading}
                disabled={loading}
                onPress={() => {
                  if (loading) return;
                  signIn({ method: "webauthn", register: true });
                }}
              >
                <Button.Label>{loading ? t("Creating account...") : t("Set passkey and create account")}</Button.Label>
              </Button>
            </View>
            <View className="flex-row justify-center">
              <Text
                className="text-center text-[13px] font-semibold text-link"
                onPress={() => {
                  router.push("/(auth)/(passkeys)/about");
                }}
              >
                {t("Learn more about passkeys")}
              </Text>
            </View>
          </View>
        </View>
      </View>
      <SignInDialog {...dialog} />
    </SafeView>
  );
}
