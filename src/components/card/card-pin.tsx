import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import reportError from "../../utils/report-error";
import { isOffboarded } from "../../utils/server";
import useConceal from "../../utils/use-conceal";
import InfoSheet from "../shared/info-sheet";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { CardWithPIN } from "../../utils/server";

export default function CardPIN({
  open,
  onClose,
  onOffboarded,
}: {
  onClose: () => void;
  onOffboarded: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const { data: card, error, refetch } = useQuery<CardWithPIN>({ queryKey: ["card", "pin"], enabled: open });
  const offboarded = open && isOffboarded(error);
  useEffect(() => {
    if (offboarded) onOffboarded();
  }, [offboarded, onOffboarded]);
  useConceal(open, onClose);
  const pin = card?.details.pin;
  return (
    <InfoSheet open={open} title={t("Card PIN")} onClose={onClose}>
      <View className="items-center gap-3 pt-7 pb-6">
        <View className="h-11 justify-center">
          {error ? (
            <Text role="alert" subHeadline className="text-center text-danger">
              {t("We couldn't load your PIN.")}
            </Text>
          ) : pin ? (
            <Text
              emphasized
              maxFontSizeMultiplier={1.2}
              className="text-[36px] leading-[44px] tracking-[0.2em] tabular-nums"
            >
              {pin}
            </Text>
          ) : (
            <Skeleton width={110} height={30} />
          )}
        </View>
        <Text subHeadline className="text-center text-muted">
          {t("Some stores and ATMs ask for it to confirm the purchase.")}
        </Text>
      </View>
      {!!error && (
        <Button
          onPress={() => {
            refetch().catch(reportError);
          }}
        >
          <Button.Label>{t("Try again")}</Button.Label>
        </Button>
      )}
    </InfoSheet>
  );
}
