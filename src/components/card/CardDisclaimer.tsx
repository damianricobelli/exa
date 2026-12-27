import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import exaCardBlob from "../../assets/images/exa-card-blob.svg";
import exaCard from "../../assets/images/exa-card.svg";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { X } from "../../generated/icons/X";
import { presentArticle } from "../../utils/intercom";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import IconButton from "../shared/IconButton";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import ThemedSvg from "../shared/ThemedSvg";

export default function CardDisclaimer({
  open,
  onClose,
  onActionPress,
}: {
  onActionPress: () => void;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ModalSheet open={open} onClose={onClose} heightPercent={100} scrollsUnderInset>
      <SafeView className="pt-0 size-full">
        <View className="absolute top-6 right-6 z-[100000]">
          <IconButton icon={X} size={25} className="text-muted" aria-label={t("Close")} onPress={onClose} />
        </View>
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 px-4 pt-4 gap-8">
              <View className="flex-1 justify-center gap-4">
                <View className="w-full aspect-square justify-center items-center relative">
                  <View className="size-full">
                    <ThemedSvg xml={exaCardBlob} width="100%" height="100%" />
                  </View>
                  <View className="size-full" style={StyleSheet.absoluteFill}>
                    <ThemedSvg xml={exaCard} width="100%" height="100%" />
                  </View>
                </View>
                <Text emphasized className="text-center text-link" title>
                  {t("Activate your new Exa Card")}
                </Text>
              </View>
              <View className="gap-5">
                <View className="gap-4">
                  <Pressable
                    onPress={() => {
                      presentArticle("10707672").catch(reportError);
                    }}
                  >
                    <Text className="text-subtle text-center" footnote>
                      <Trans
                        i18nKey="By continuing, you accept both the notice below and the <terms>Terms and Conditions</terms> of the Exa Card."
                        components={{
                          terms: <Text className="text-link" footnote />,
                        }}
                      />
                    </Text>
                  </Pressable>
                  <Button onPress={onActionPress}>
                    <Button.Label>{t("Accept and enable card")}</Button.Label>
                  </Button>
                </View>
                <Text className="text-subtle" caption>
                  <Trans
                    i18nKey="The Exa Card is issued by Third National pursuant to a license from Visa. Any credit issued by <protocol>Exactly Protocol</protocol> subject to its separate terms and conditions. Third National is not a party to any agreement with <protocol>Exactly Protocol</protocol> and is not responsible for any funding or credit arrangement between user and <protocol>Exactly Protocol</protocol>."
                    components={{
                      protocol: (
                        <Text
                          role="link"
                          className="text-subtle underline"
                          caption
                          onPress={() => {
                            openBrowser("https://exact.ly/").catch(reportError);
                          }}
                        />
                      ),
                    }}
                  />
                </Text>
              </View>
            </View>
          </View>
          <Inset />
        </ScrollView>
      </SafeView>
    </ModalSheet>
  );
}
