import React, { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function ManualRepaymentSheet({
  open,
  onClose,
  onActionPress,
  penaltyRate,
}: {
  onActionPress: () => void;
  onClose: () => void;
  open: boolean;
  penaltyRate?: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [acknowledged, setAcknowledged] = useState(true);
  return (
    <ModalSheet key={open ? "open" : "closed"} open={open} onClose={onClose} scrollsUnderInset>
      <SafeView className="pt-0 size-full bg-background">
        <ScrollView className="web:max-h-screen">
          <View className="size-full flex-1">
            <View className="flex-1 px-6 pt-6 gap-4">
              <View className="flex-1 gap-6">
                <Text emphasized headline>
                  {t("How installment repayment works")}
                </Text>
                <Text subHeadline className="text-muted">
                  <Trans
                    i18nKey="When you make a purchase using an installment plan, <highlight>you must pay each installment manually before the due date.</highlight> Otherwise, a daily penalty of {{rate}} is added while the payment is late."
                    values={{
                      rate: (penaltyRate ? Number(penaltyRate * 86_400n) / 1e18 : 0).toLocaleString(language, {
                        style: "percent",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    }}
                    components={{ highlight: <Text className="text-info" /> }}
                  />
                </Text>
              </View>
              <Separator className="h-px border-border py-1" />
              <View className="gap-5">
                <Pressable
                  className="flex-row items-center gap-4 flex-1 justify-start"
                  onPress={() => {
                    setAcknowledged(!acknowledged);
                  }}
                >
                  <View className="flex-row cursor-pointer gap-2 flex-1 items-center">
                    <View
                      className={cn(
                        "w-4 h-4 border-accent border rounded-sm justify-center items-center",
                        acknowledged ? "bg-accent" : "bg-transparent",
                      )}
                    >
                      {acknowledged && <Check size={12} className="text-white" />}
                    </View>
                    <Text className="text-muted flex-1" caption>
                      {t("I understand I have to repay each installment before the due date to avoid daily penalties.")}
                    </Text>
                  </View>
                </Pressable>
                <Button onPress={onActionPress} disabled={!acknowledged}>
                  <Button.Label>{t("Close")}</Button.Label>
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
