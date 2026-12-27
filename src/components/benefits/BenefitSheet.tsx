import cn from "../../utils/cn";
import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ExternalLink } from "../../generated/icons/ExternalLink";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import Image from "../shared/Image";
import ModalSheet, { Scroll } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type { Benefit } from "./BenefitsSection";

type BenefitSheetProperties = {
  benefit: Benefit | undefined;
  onClose: () => void;
  open: boolean;
};

export default function BenefitSheet({ benefit, open, onClose }: BenefitSheetProperties) {
  const {
    t,
    i18n: { language },
  } = useTranslation();

  if (!benefit) return null;

  const LogoComponent = benefit.logo;

  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full bg-background">
        <Scroll>
          <View className="gap-2 px-6 pt-10">
            <View className="gap-2 pb-4">
              {benefit.image ? (
                <Image
                  source={benefit.image}
                  contentFit="contain"
                  className="w-full aspect-square max-h-52 self-center"
                  role="img"
                  aria-label={t(benefit.partner)}
                />
              ) : (
                <View className="flex-row items-center gap-2">
                  <LogoComponent width={32} height={32} />
                  <Text emphasized title3>
                    {t(benefit.partner)}
                  </Text>
                </View>
              )}
              <Text emphasized title className={cn(benefit.image && "text-center")}>
                {t(benefit.longTitle ?? benefit.title)}
              </Text>
              {benefit.features && (
                <View className="gap-6 pt-4">
                  {benefit.features.map(({ icon: Icon, title, description }) => (
                    <View key={title} className="flex-row gap-4">
                      <Icon size={24} className="text-link" />
                      <View className="flex-1 gap-1">
                        <Text emphasized headline>
                          {t(title)}
                        </Text>
                        <Text footnote className="text-muted">
                          {t(description)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {benefit.descriptions && (
                <View className="gap-4">
                  {benefit.descriptions.map((description) => (
                    <Text key={description} subHeadline className="text-muted">
                      {t(description)}
                    </Text>
                  ))}
                </View>
              )}
            </View>
            <Button
              className="bg-accent justify-between min-h-16 p-4"
              onPress={() => {
                const { url, external } = benefit;
                if (!url) return;
                openBrowser(url.replace("{language}", language.split("-")[0] ?? "en"), { external }).catch(reportError);
              }}
            >
              <Button.Label>{benefit.buttonText ? t(benefit.buttonText) : t("Get benefit")}</Button.Label>
              <ExternalLink size={20} className="text-accent-foreground" />
            </Button>
          </View>
        </Scroll>
      </SafeView>
    </ModalSheet>
  );
}
