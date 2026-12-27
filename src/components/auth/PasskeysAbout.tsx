import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useRouter } from "expo-router";

import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type { ParseKeys } from "i18next";

export default function PasskeysAbout() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <SafeView className="size-full pt-0 bg-background">
      <View className="items-center relative bg-background justify-between size-full">
        <View className="relative h-1 w-10 rounded-full mt-2 bg-surface" />
        <View className="flex-1 py-12 px-4 items-center">
          <View className="flex-1 justify-between gap-6">
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              <View className="flex-1 gap-12">
                <View className="gap-6">
                  <Text className="text-[17px] font-semibold text-left">{t("How passkeys work")}</Text>
                  <Text className="text-[16px] text-muted text-left">
                    {t(
                      "Passkeys replace passwords with cryptographic keys. Your private key stays on your device, while the public key is shared with the service. This ensures secure and seamless authentication.",
                    )}
                  </Text>
                </View>
                <View className="gap-6">
                  <Text className="text-[17px] font-semibold text-left">{t("Passkeys advantages")}</Text>
                  {advantages.map(({ title, body }) => (
                    <View key={title} className="gap-4">
                      <Text callout emphasized className="text-muted">
                        {t(title)}
                      </Text>
                      <Text callout className="text-muted">
                        {t(body)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
            <Button
              variant="secondary"
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/passkeys");
                }
              }}
            >
              <Button.Label>{t("Close")}</Button.Label>
            </Button>
          </View>
        </View>
      </View>
    </SafeView>
  );
}

const advantages: { body: ParseKeys; title: ParseKeys }[] = [
  { title: "Strong credentials.", body: "Every passkey is strong. They’re never guessable, reused, or weak." },
  {
    title: "Safe from server leaks.",
    body: "Because servers only keep public keys, servers are less valuable targets for hackers.",
  },
  {
    title: "Safe from phishing.",
    body: "Passkeys are intrinsically linked with the app or website they were created for, so people can never be tricked into using their passkey to sign in to a fraudulent app or website.",
  },
];
