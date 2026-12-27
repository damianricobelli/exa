import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";

import calendarRollover from "../../assets/images/calendar-rollover.svg";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Calendar } from "../../generated/icons/Calendar";
import { CirclePercent } from "../../generated/icons/CirclePercent";
import { Siren } from "../../generated/icons/Siren";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useRolloverCheck from "../../utils/useRolloverCheck";
import ModalSheet, { Inset, ScrollView } from "../shared/ModalSheet";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import ThemedSvg from "../shared/ThemedSvg";
import Separator from "../shared/Separator";

export default function RolloverIntroSheet({
  payment,
  onClose,
}: {
  onClose: () => void;
  payment?: { chainId: number; maturity: string };
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [displayPayment, setDisplayPayment] = useState(payment);
  const { checking, check, cancel } = useRolloverCheck(displayPayment?.chainId ?? chain.id);

  if (payment) {
    if (payment !== displayPayment) setDisplayPayment(payment);
    if (!open) setOpen(true);
  }

  const close = useCallback(() => {
    cancel();
    setOpen(false);
    onClose();
  }, [cancel, onClose]);

  useEffect(() => cancel, [cancel, displayPayment]);

  const navigate = useCallback(() => {
    check()
      .then((ok) => {
        if (!ok) return;
        queryClient.setQueryData<boolean>(["settings", "rollover-intro-shown"], true);
        close();
        router.navigate({
          pathname: "/roll-debt",
          params: { maturity: displayPayment?.maturity, chainId: displayPayment && String(displayPayment.chainId) },
        });
      })
      .catch(reportError);
  }, [check, close, router, displayPayment]);

  return (
    <ModalSheet open={open} onClose={close} scrollsUnderInset>
      <ScrollView className="web:max-h-screen">
        <View className="bg-background pt-6">
          <View className="aspect-[2] justify-center items-center">
            <View className="size-full" style={StyleSheet.absoluteFill}>
              <ThemedSvg xml={calendarRollover} width="100%" height="100%" />
            </View>
          </View>
          <Separator className="h-px border-border" />
          <View className="pt-8 px-6 flex-1 bg-background">
            <View className="gap-10">
              <View className="gap-5">
                <Text emphasized title3>
                  {t("Refinance your debt")}
                </Text>
                <Text className="text-muted" subHeadline>
                  {t(
                    "Roll over your debt to avoid penalties and gain more time to repay. It’s a smart way to manage your cash flow and possibly reduce your rate.",
                  )}
                </Text>
              </View>
              <View className="gap-4">
                <View className="flex-row gap-2 items-center justify-center">
                  <Siren strokeWidth={2.5} className="text-link" />
                  <Text className="text-link" emphasized subHeadline>
                    {t("Avoid penalties by extending your deadline")}
                  </Text>
                </View>
                <View className="flex-row gap-2 items-center justify-center">
                  <CirclePercent strokeWidth={2.5} className="text-link" />
                  <Text className="text-link" emphasized subHeadline>
                    {t("Refinance at a better rate")}
                  </Text>
                </View>
                <View className="flex-row gap-2 items-center justify-center">
                  <Calendar strokeWidth={2.5} className="text-link" />
                  <Text className="text-link" emphasized subHeadline>
                    {t("Get more time to repay")}
                  </Text>
                </View>
              </View>
              <Button loading={checking} onPress={navigate}>
                <Button.Label>{t("Review refinance details")}</Button.Label>
              </Button>
            </View>
          </View>
        </View>
        <Inset />
      </ScrollView>
    </ModalSheet>
  );
}
