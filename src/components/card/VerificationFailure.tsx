import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import verifyIdentity from "../../assets/images/verify-identity.webp";
import { Headset } from "../../generated/icons/Headset";
import { newMessage } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import Image from "../shared/Image";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function VerificationFailure({ open, onClose }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 px-4 pt-4">
              <View className="flex-1 justify-center gap-4">
                <Image source={verifyIdentity} contentFit="contain" className="w-full aspect-square px-12" />
              </View>
              <View className="gap-5">
                <Text emphasized className="text-center text-link" title>
                  {t("We couldn’t verify your identity")}
                </Text>
                <Text className="text-subtle text-center" footnote>
                  {t("This may be due to missing or incorrect information. Please contact support to resolve it.")}
                </Text>
                <Button
                  onPress={() => {
                    newMessage(t("My identity verification failed. Can you help me?")).catch(reportError);
                  }}
                >
                  <Button.Label>{t("Contact support")}</Button.Label>
                </Button>
              </View>
            </View>
          </View>
          <Inset />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}
