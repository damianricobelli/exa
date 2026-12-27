import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { SIGNATURE_PRODUCT_ID } from "@exactly/common/panda";

import Logo from "../../assets/images/logo.svg";
import useColor from "../../utils/useColor";
import CardContents from "../card/exa-card/CardContents";
import InfoSheet from "../shared/InfoSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TextButton from "../shared/TextButton";

export default function Door({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const foreground = useColor("foreground");
  const [help, setHelp] = useState(false);
  return (
    <View className="size-full flex-row bg-background">
      <ScrollView
        className="w-1/2 grow-0"
        contentContainerClassName="min-h-full px-7 pt-9 pb-7 web:split:px-18"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center gap-2.5">
          <Logo width={34} height={34} color={foreground} />
          <Text emphasized className="text-[1.375rem]">
            Exa
          </Text>
        </View>
        <View className="my-auto max-w-110 items-start gap-4 py-8">{children}</View>
        <TextButton
          footnote
          align="start"
          onPress={() => {
            setHelp(true);
          }}
        >
          {t("Can't sign in?")}
        </TextButton>
      </ScrollView>
      <View className="w-1/2 items-center justify-center bg-accent p-10">
        <View
          role="img"
          aria-label={t("Exa Card")}
          className="aspect-[1.586] w-full max-w-115 overflow-hidden rounded-3xl bg-card shadow-dialog"
        >
          <CardContents disabled={false} frozen={false} revealing={false} productId={SIGNATURE_PRODUCT_ID} />
        </View>
      </View>
      <InfoSheet
        open={help}
        title={t("If you can't sign in")}
        onClose={() => {
          setHelp(false);
        }}
      >
        <Text subHeadline>
          {t(
            "If your passkey is on your phone, choose “Sign in with passkey” and scan the QR code your browser shows.",
          )}
        </Text>
        <Text subHeadline>
          {t("If you saved it in iCloud Keychain or Google, sign in to that account on this computer.")}
        </Text>
        <Button
          onPress={() => {
            setHelp(false);
          }}
        >
          <Button.Label>{t("Got it")}</Button.Label>
        </Button>
      </InfoSheet>
    </View>
  );
}
