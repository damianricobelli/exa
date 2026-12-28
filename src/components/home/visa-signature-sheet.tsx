import React from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import { useRouter } from "expo-router";

import { useMutation } from "@tanstack/react-query";

import SignatureCard from "../../assets/images/signature-full.svg";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { setCardStatus } from "../../utils/server";
import { toast } from "../../utils/toast";
import InfoSheet from "../shared/info-sheet";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function VisaSignatureSheet({ open, onClose }: { onClose: () => void; open: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: upgrade, isPending } = useMutation({
    mutationFn: setCardStatus,
    onSuccess: async () => {
      await queryClient.resetQueries({ queryKey: ["card", "details"] });
      toast.success(t("Card upgraded successfully"));
      onClose();
      router.navigate("/card");
    },
    onError: (error) => {
      reportError(error);
    },
    meta: { toast: () => [t("We couldn't switch your card to Signature. Please try again.")] },
  });
  return (
    <InfoSheet open={open} title={t("Switch to Visa Signature")} onClose={onClose}>
      <View className="aspect-[1.586] w-full">
        <SignatureCard
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid"
          {...(Platform.OS === "web" ? undefined : { shouldRasterizeIOS: true })}
        />
      </View>
      <Text subHeadline>
        {t("Your new card includes car rental discounts, travel assistance and more. Visa provides the benefits.")}
      </Text>
      <Text footnote className="text-muted">
        {t("Your current card is deactivated. Remove it from your phone's wallet and add the new one.")}
      </Text>
      <Button
        loading={isPending}
        onPress={() => {
          upgrade("DELETED");
        }}
      >
        <Button.Label>{t("Switch to Signature")}</Button.Label>
      </Button>
    </InfoSheet>
  );
}
