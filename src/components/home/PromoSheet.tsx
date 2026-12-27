import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import exaPromo from "../../assets/images/exa-promo.svg";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { presentArticle } from "../../utils/intercom";
import { getPromoMonths } from "../../utils/promo";
import reportError from "../../utils/reportError";
import ModalSheet from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import ThemedSvg from "../shared/ThemedSvg";

function ExaBanner() {
  return (
    <View style={StyleSheet.absoluteFill} className="bg-accent">
      <ThemedSvg xml={exaPromo} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
    </View>
  );
}

export default function PromoSheet({
  open,
  onClose,
  onActionPress,
}: {
  onActionPress: () => void;
  onClose: () => void;
  open: boolean;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { promoEnd, refund } = getPromoMonths(language);
  return (
    <ModalSheet open={open} onClose={onClose} queued>
      <SafeView className="pt-0 bg-background">
        <View>
          <View className="rounded-2xl border-4 border-background overflow-hidden aspect-[1.7410714285714286]">
            <ExaBanner />
          </View>
        </View>
        <View className="gap-6 pt-6 px-6">
          <View className="gap-6 items-center px-8 pb-6">
            <View className="flex-row self-center bg-success min-h-5 rounded-sm items-center justify-center px-1">
              <Text className="text-success-foreground uppercase text-center" caption2 emphasized>
                {t("Limited-time offer")}
              </Text>
            </View>
            <Text emphasized title className="text-link text-center">
              {t("Pay Later at 0% interest")}
            </Text>
            <Text footnote className="text-muted text-center">
              {t(
                "Pay in 1, 2, or 3 installments at 0% interest on Exa Card purchases up to {{limit}}, through {{promoEnd}}. Interest is reimbursed in early {{refund}}.",
                {
                  limit: `$${(5000).toLocaleString(language, { maximumFractionDigits: 0 })}`,
                  promoEnd,
                  refund,
                },
              )}
            </Text>
          </View>
          <View className="gap-6">
            <Button
              onPress={() => {
                onClose();
                onActionPress();
              }}
            >
              <Button.Label>{t("Choose 0% installments")}</Button.Label>
            </Button>
            <Text
              className="text-link text-center"
              onPress={() => {
                presentArticle("14424639").catch(reportError);
              }}
              emphasized
              footnote
            >
              {t("Learn more about the promo")}
            </Text>
          </View>
        </View>
      </SafeView>
    </ModalSheet>
  );
}
