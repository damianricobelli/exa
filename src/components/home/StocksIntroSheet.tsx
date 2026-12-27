import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import stocks from "../../assets/images/stocks.webp";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { X } from "../../generated/icons/X";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import IconButton from "../shared/IconButton";
import Image from "../shared/Image";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function StocksIntroSheet({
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
    <ModalSheet open={open} onClose={onClose} heightPercent={100}>
      <SafeView className="pt-0 flex-1 bg-background">
        <View className="size-full p-4 pb-0 gap-4">
          <IconButton className="self-end text-muted" icon={X} aria-label={t("Close")} onPress={onClose} />
          <View className="flex-1 items-center gap-16">
            <Image source={stocks} contentFit="contain" className="w-full max-w-74 aspect-square shrink" />
            <View className="items-center gap-6 max-w-75">
              <Text
                className="rounded-sm px-1 py-0.5 font-semibold uppercase text-success-foreground bg-success"
                caption2
              >
                {t("NEW")} - {t("Tokenized stocks")}
              </Text>
              <View className="gap-4">
                <Text emphasized title className="text-center">
                  {t("Invest in companies you know")}
                </Text>
                <Text callout className="text-muted text-center">
                  {t("Tesla, Apple, Meta and more, now available as tokenized stocks.")}
                </Text>
              </View>
            </View>
          </View>
          <View className="gap-6">
            <Button
              onPress={() => {
                onClose();
                onActionPress();
              }}
            >
              <Button.Label>{t("Start now")}</Button.Label>
            </Button>
            <Text
              emphasized
              footnote
              className="text-link text-center"
              onPress={() => {
                presentArticle("17155255").catch(reportError);
              }}
            >
              {t("Learn more")}
            </Text>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
